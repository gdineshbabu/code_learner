import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: State fundamentals                                                */
/* -------------------------------------------------------------------------- */

const stateFundamentals: Lesson = {
  slug: "state-fundamentals",
  title: "State: A Component's Memory and Why It Is a Snapshot",
  level: "beginner",
  minutes: 35,
  summary: "Learn why local variables cannot hold UI data, how `useState` gives components memory, why state behaves like a snapshot, and how React batches and queues updates.",
  objectives: [
    "Explain why a regular variable cannot drive UI changes",
    "Use `useState` to add memory to a component",
    "Predict what `setCount(count + 1)` called three times does, and fix it with an updater",
    "Explain automatic batching and how it changed in React 18",
  ],
  keyConcepts: ["useState", "State as a snapshot", "Re-render trigger", "Updater function", "Update queue", "Automatic batching", "State is per instance", "Minimal state"],

  what: `**State** is data a component remembers between renders and that, when changed, causes the component to render again. You add it with the \`useState\` hook:

\`\`\`tsx
const [count, setCount] = useState(0);
\`\`\`

\`useState\` returns the **current value** for this render and a **setter function**. Calling the setter stores a new value and asks React to re-render the component. Each component instance has its own independent state: render \`<Counter />\` twice and you get two separate counters.`,

  why: `Interactive UI needs memory: the text typed into a field, which tab is selected, whether a menu is open, which items are in a cart. A local variable cannot provide it, for two reasons:

1. **Local variables do not persist.** The component function runs from scratch on every render, so \`let count = 0\` is reset each time.
2. **Changing a local variable does not trigger a render.** React has no idea it changed, so the screen never updates.

State solves both: React stores the value outside your function (on the component's fiber) and re-renders when you call the setter. Understanding the *snapshot* behaviour is what separates code that works from code with subtle "my update was lost" bugs in production.`,

  how: `1. On the first render, \`useState(0)\` stores \`0\` for this component instance and returns \`[0, setCount]\`.
2. A click handler calls \`setCount(1)\`. React **queues** the update; it does not change \`count\` in the running code.
3. After the handler finishes, React processes the queue and **re-renders**: it calls \`Counter()\` again.
4. This time \`useState(0)\` ignores its argument and returns the stored value: \`[1, setCount]\`.
5. React commits the new output to the DOM.

The key insight: **inside a given render, \`count\` is a constant.** Every function created during that render (event handlers, timeouts) sees the value from that render, a *snapshot*. Setting state requests the *next* render; it never mutates the current one.`,

  subtopics: [
    {
      title: "Why local variables are not enough",
      body: `A variable declared in the component body is created fresh on every call. Updating it in a handler changes a copy that is thrown away, and nothing tells React to render again.`,
      code: {
        language: "tsx",
        code: `// ❌ Does not work
function Counter() {
  let count = 0;
  return <button onClick={() => { count = count + 1; }}>{count}</button>; // always 0
}

// ✅ State persists and triggers a re-render
function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}`,
      },
    },
    {
      title: "State as a snapshot",
      body: `Each render has its own props, state and event handlers, fixed at the time of that render. That is why code like this surprises people:

\`\`\`tsx
function handleClick() {
  setCount(count + 1);
  console.log(count); // still the old value!
}
\`\`\`

The log runs during the *current* render's handler, where \`count\` is a constant. Similarly, a \`setTimeout\` started in this handler will see this render's \`count\` even if it fires after several re-renders. This is consistent and predictable once you think "each render is a frame of a film".

> [!TIP]
> If you need the value you just set, compute it into a variable first: \`const next = count + 1; setCount(next); doSomething(next);\`.`,
    },
    {
      title: "Queueing updates with updater functions",
      body: `Calling \`setCount(count + 1)\` three times in one handler increments **once**, because all three read the same snapshot (\`0 + 1\` three times). To base an update on the *pending* value, pass an **updater function**:

\`\`\`tsx
setCount((c) => c + 1);
setCount((c) => c + 1);
setCount((c) => c + 1); // count becomes 3
\`\`\`

React puts each argument into a queue. During the next render it processes the queue in order: a plain value *replaces* the pending state; a function is *called* with the pending state. Updater functions must be pure because Strict Mode calls them twice in development.

By convention, name the parameter after the state (\`c\` for \`count\`, \`prev\`, or \`prevTodos\`). The lesson *useState in depth* covers the queue, lazy initialisation and bail-outs in more detail.`,
    },
    {
      title: "Automatic batching",
      body: `React groups multiple state updates into **one re-render**. Inside a click handler that calls three setters, React renders once after the handler finishes, not three times. This avoids wasted renders and prevents users from seeing half-updated UI.

- **Since React 18 (with \`createRoot\`)**, batching is automatic **everywhere**: event handlers, promises, \`setTimeout\`, native event listeners.
- **Before React 18**, batching happened only inside React event handlers. Updates in a \`setTimeout\` or after \`await\` caused one render *per* setter call.
- To force a synchronous render (rarely needed, for example to measure the DOM immediately), wrap the update in \`flushSync\` from \`react-dom\`.`,
    },
    {
      title: "Deciding what goes in state",
      body: `Keep state **minimal**. Before adding a state variable, ask:

1. Does it stay the same over time? Then it is a constant, not state.
2. Is it passed in from a parent? Then it is a prop.
3. Can you compute it from existing state or props? Then **derive it during render** (\`const total = items.length\`), do not store it.

Duplicated or derived state must be kept in sync manually and inevitably drifts. A full-name field computed from first and last name, a filtered list, a count of selected items: all are derived values.`,
    },
  ],

  syntax: {
    body: "`useState` must be called at the top level of a component (not in loops, conditions or nested functions). TypeScript infers the type from the initial value; pass a type argument when it cannot.",
    code: {
      language: "tsx",
      code: `import { useState } from "react";

function SignupForm() {
  const [email, setEmail] = useState("");               // string
  const [agreed, setAgreed] = useState(false);          // boolean
  const [tags, setTags] = useState<string[]>([]);       // explicit type for empty array
  const [user, setUser] = useState<User | null>(null);  // nullable

  setEmail("ada@example.com");          // next value
  setTags((prev) => [...prev, "new"]);  // updater based on pending value
}`,
    },
  },

  examples: [
    {
      id: "snapshot-queue",
      title: "Replacing vs updating: modelling React's update queue",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// React processes queued updates in order during the next render.
function processQueue(baseState, queue) {
  let state = baseState;
  for (const update of queue) {
    state = typeof update === "function" ? update(state) : update;
  }
  return state;
}

const count = 0; // the snapshot for the current render

// setCount(count + 1) three times: every call captured the same snapshot
console.log(processQueue(count, [count + 1, count + 1, count + 1]));

// setCount(c => c + 1) three times: each receives the pending value
console.log(processQueue(count, [(c) => c + 1, (c) => c + 1, (c) => c + 1]));

// Mixed: setCount(count + 5); setCount(c => c + 1); setCount(42)
console.log(processQueue(count, [count + 5, (c) => c + 1, 42]));`,
      expectedOutput: `1
3
42`,
      explanation: "A value replaces the pending state; a function computes from it. The first queue is `[1, 1, 1]` because all three expressions were evaluated with `count === 0` before any update was applied.",
    },
    {
      id: "snapshot-timeout",
      title: "Handlers and timeouts see their render's snapshot",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each render creates its own handler that closes over that render's state.
function makeRender(count) {
  return {
    count,
    onClick() {
      setTimeout(() => console.log("alert shows", count), 0);
    },
  };
}

const render1 = makeRender(0);
render1.onClick();            // user clicks while count is 0
const render2 = makeRender(5); // state changes and React re-renders before the timeout fires
console.log("screen shows", render2.count);`,
      expectedOutput: `screen shows 5
alert shows 0`,
      explanation: "The timeout was scheduled by render 1's handler, so it reads render 1's `count`. This is not a bug in React; it is how closures work. When you need the latest value in an async callback, use an updater function or a ref (see useRef).",
    },
    {
      id: "batching-model",
      title: "Batching: many setters, one render",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A tiny store that batches updates until the current task ends.
function createRoot(component) {
  const state = { count: 0, flag: false };
  const queue = [];
  let scheduled = false;
  let renders = 0;

  function setState(key, value) {
    queue.push([key, value]);
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(flush); // React 18+: batch across the whole task
    }
  }

  function flush() {
    scheduled = false;
    for (const [key, value] of queue.splice(0)) {
      state[key] = typeof value === "function" ? value(state[key]) : value;
    }
    renders++;
    console.log("render #" + renders, component(state));
  }

  return { setState };
}

const root = createRoot((s) => "count=" + s.count + " flag=" + s.flag);

// Three updates in one "event handler" produce one render.
root.setState("count", (c) => c + 1);
root.setState("count", (c) => c + 1);
root.setState("flag", true);

// Updates after an await are batched too (since React 18).
await Promise.resolve();
setTimeout(() => {
  root.setState("count", (c) => c + 10);
  root.setState("flag", false);
}, 0);`,
      expectedOutput: `render #1 count=2 flag=true
render #2 count=12 flag=false`,
      explanation: "Updates are queued and flushed together, producing one render per batch rather than one per setter. Before React 18, the two updates in the `setTimeout` would have caused two separate renders because batching only applied inside React event handlers.",
    },
    {
      id: "real-world-cart-state",
      title: "Real-world: minimal state with derived values",
      level: "real-world",
      language: "tsx",
      filename: "CartSummary.tsx",
      code: `import { useState } from "react";

type Line = { id: string; name: string; priceCents: number; qty: number };

export function Cart({ initialLines }: { initialLines: Line[] }) {
  const [lines, setLines] = useState(initialLines);
  const [coupon, setCoupon] = useState("");

  // Derived during render: never stored in state
  const subtotal = lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
  const discount = coupon.trim().toUpperCase() === "SAVE10" ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal - discount;
  const itemCount = lines.reduce((n, l) => n + l.qty, 0);

  function increment(id: string) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, qty: l.qty + 1 } : l)));
  }

  return (
    <section>
      <h2>Cart ({itemCount})</h2>
      <ul>
        {lines.map((l) => (
          <li key={l.id}>
            {l.name} × {l.qty} <button onClick={() => increment(l.id)}>+</button>
          </li>
        ))}
      </ul>
      <input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Coupon" />
      <p>Total: {(total / 100).toFixed(2)}</p>
    </section>
  );
}`,
      explanation: "Only `lines` and `coupon` are state. Subtotal, discount, total and item count are computed each render, so they can never disagree with the lines. The increment uses an updater and creates a new array (immutable update), which is covered in detail in *Immutable state updates*.",
    },
  ],

  visualization: {
    id: "react-state-updates",
    caption: "Click the buttons that call `setCount(count + 1)` versus `setCount(c => c + 1)` several times. Watch the update queue fill during the handler, then drain in order at the next render, and see why the first variant only increments once.",
  },

  internals: `### Where state is stored

State does not live in your function. Each component instance has a **fiber**, and the fiber holds a linked list of **hooks** in the order they were called. \`useState\` on the first render creates a hook object \`{ memoizedState, queue, next }\`; on later renders React walks the same list in the same order and returns each hook's stored value. This is why hooks must be called unconditionally and in the same order every render: the *call order* is the only way React matches a \`useState\` call to its stored state.

### What the setter does

The setter is bound to its hook's queue. Calling it creates an update object \`{ action, lane, next }\`, appends it to the queue, and schedules a render for that fiber's root with a priority (lane) based on where the update came from. The new value is computed only when React renders the component and processes the queue.

### Bailing out

If the new state is identical to the current state according to \`Object.is\`, React may skip re-rendering the component and its children. This is why mutating an object and passing the same reference to the setter does nothing: \`Object.is(obj, obj)\` is \`true\`. Always create a new object or array to signal a change.`,

  mistakes: [
    {
      title: "Expecting state to change immediately after the setter",
      explanation: "The setter schedules a re-render; the variable in the current render keeps its snapshot value.",
      wrong: { language: "tsx", code: `function handleSubmit() {
  setStatus("sending");
  if (status === "sending") showSpinner(); // status is still the old value
}` },
      right: { language: "tsx", code: `function handleSubmit() {
  setStatus("sending");
  showSpinner(); // or render the spinner from status in JSX
}` },
    },
    {
      title: "Using the stale value for consecutive updates",
      explanation: "Several updates based on the current snapshot overwrite each other. Use updater functions when the next state depends on the previous one.",
      wrong: { language: "tsx", code: `function addThree() {
  setScore(score + 1);
  setScore(score + 1);
  setScore(score + 1); // +1 total
}` },
      right: { language: "tsx", code: `function addThree() {
  setScore((s) => s + 1);
  setScore((s) => s + 1);
  setScore((s) => s + 1); // +3
}` },
    },
    {
      title: "Storing derived data in state",
      explanation: "Keeping `fullName` or `filteredItems` in state means updating them every time their sources change, and forgetting once causes inconsistent UI. Compute them during render.",
      wrong: { language: "tsx", code: `const [first, setFirst] = useState("");
const [last, setLast] = useState("");
const [fullName, setFullName] = useState(""); // must be kept in sync` },
      right: { language: "tsx", code: `const [first, setFirst] = useState("");
const [last, setLast] = useState("");
const fullName = \`\${first} \${last}\`.trim();` },
    },
    {
      title: "Mutating state in place",
      explanation: "`items.push(x); setItems(items)` passes the same array reference. React compares with `Object.is`, sees no change and may skip the render. Create a new array: `setItems([...items, x])`.",
    },
  ],

  bestPractices: [
    "Keep state minimal; derive everything that can be computed from props or other state.",
    "Use an updater function whenever the next state depends on the previous state, especially in async code.",
    "Group related values that always change together into one state object, but avoid deeply nested state.",
    "Treat state as immutable: always pass a new object or array to the setter.",
    "Name state pairs `[thing, setThing]` and give empty arrays/nullable values an explicit TypeScript type.",
  ],

  interview: [
    {
      question: "What does it mean that state is a snapshot?",
      answer: "Within a single render, state values are constants. Event handlers and closures created during that render see those values, even if they run later. Calling a setter does not change the current variable; it queues an update and schedules a new render in which `useState` returns the new value.",
      level: "beginner",
    },
    {
      question: "Why does calling `setCount(count + 1)` three times only increment by one, and how do you fix it?",
      answer: "All three calls are evaluated with the same snapshot, so the queue is three replacements with the same value. Passing updater functions (`setCount(c => c + 1)`) makes React compute each from the pending state, giving +3.",
      level: "beginner",
    },
    {
      question: "What changed about batching in React 18?",
      answer: "React 18 with `createRoot` batches all state updates automatically, including those in promises, timeouts and native event handlers. Before 18 only updates inside React synthetic event handlers were batched, so updates after `await` or in `setTimeout` rendered once per setter. `flushSync` opts out when a synchronous render is required.",
      level: "intermediate",
    },
    {
      question: "How does React know which state belongs to which `useState` call?",
      answer: "By call order. Each fiber has a linked list of hooks; React walks it in the order hooks are called during render. That is why hooks cannot be called conditionally or in loops: a changed order would hand one hook another hook's state.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "process-queue",
      title: "Implement React's state update queue",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `getFinalState(baseState, queue)`. Each item in `queue` is either a value (replace the pending state with it) or a function (call it with the pending state and use its return value). Return the state after processing the whole queue in order.",
      requirements: ["Process updates in order", "Distinguish values from updater functions", "Return the final state"],
      input: "getFinalState(0, [1, (n) => n + 1, 42, (n) => n * 2])",
      expectedOutput: "84",
      starter: `function getFinalState(baseState, queue) {
  let finalState = baseState;
  // process the queue
  return finalState;
}
`,
      hints: ["Loop over the queue with `for...of`.", "Check `typeof update === \"function\"` to decide between calling it and replacing."],
      tests: [
        { description: "three replacements", call: "getFinalState(0, [1, 1, 1])", expected: 1 },
        { description: "three updaters", call: "getFinalState(0, [(n) => n + 1, (n) => n + 1, (n) => n + 1])", expected: 3 },
        { description: "mixed queue", call: "getFinalState(0, [1, (n) => n + 1, 42, (n) => n * 2])", expected: 84 },
        { description: "empty queue keeps base state", call: "getFinalState(7, [])", expected: 7, hidden: true },
      ],
      solution: `function getFinalState(baseState, queue) {
  let finalState = baseState;
  for (const update of queue) {
    finalState = typeof update === "function" ? update(finalState) : update;
  }
  return finalState;
}`,
      explanation: "This is precisely what React does with a hook's queue during the next render. It also shows why storing a function *as state* needs a wrapper: `setFn(() => myFn)`, because a bare function would be treated as an updater.",
    },
    {
      kind: "code",
      id: "batched-store",
      title: "A store that batches renders",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createStore(initial, render)\` returning \`{ setState, getState }\`.

- \`setState(update)\` queues \`update\` (a value or an updater function) and must **not** call \`render\` synchronously.
- All updates queued in the same synchronous task are applied together in **one** microtask, after which \`render(state)\` is called **once**.
- \`getState()\` returns the last *committed* state (not including queued updates).`,
      requirements: ["Queue updates", "Flush once per batch via `queueMicrotask` or a resolved promise", "Call render once per batch"],
      input: "three setState calls in one task",
      expectedOutput: "render called once with the final state",
      starter: `function createStore(initial, render) {
  let state = initial;
  return {
    setState(update) {
      state = typeof update === "function" ? update(state) : update;
      render(state);
    },
    getState: () => state,
  };
}
`,
      hints: [
        "Keep an array `queue` and a boolean `scheduled`.",
        "On the first `setState` of a batch, call `queueMicrotask(flush)` and set `scheduled = true`.",
        "In `flush`, reduce the queue into the state, clear it, reset `scheduled`, then call `render(state)`.",
      ],
      tests: [
        {
          description: "three updates, one render with the final state",
          call: `(async () => { const renders = []; const s = createStore(0, (v) => renders.push(v)); s.setState((n) => n + 1); s.setState((n) => n + 1); s.setState(10); await Promise.resolve(); await Promise.resolve(); return renders; })()`,
          expected: [10],
        },
        {
          description: "getState is unchanged until the flush",
          call: `(async () => { const s = createStore(1, () => {}); s.setState(2); const before = s.getState(); await new Promise((r) => setTimeout(r, 0)); return [before, s.getState()]; })()`,
          expected: [1, 2],
        },
        {
          description: "separate tasks produce separate renders",
          call: `(async () => { const renders = []; const s = createStore(0, (v) => renders.push(v)); s.setState((n) => n + 1); await new Promise((r) => setTimeout(r, 0)); s.setState((n) => n + 1); await new Promise((r) => setTimeout(r, 0)); return renders; })()`,
          expected: [1, 2],
          hidden: true,
        },
      ],
      solution: `function createStore(initial, render) {
  let state = initial;
  let queue = [];
  let scheduled = false;

  function flush() {
    scheduled = false;
    const updates = queue;
    queue = [];
    for (const update of updates) {
      state = typeof update === "function" ? update(state) : update;
    }
    render(state);
  }

  return {
    setState(update) {
      queue.push(update);
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(flush);
      }
    },
    getState: () => state,
  };
}`,
      explanation: "Deferring work to a microtask means every update made in the current synchronous code is collected before rendering. React's real scheduler is more sophisticated (lanes, priorities, transitions) but the observable effect for ordinary updates is the same: one render per batch, and the current snapshot is unaffected until then.",
    },
    {
      kind: "self-check",
      id: "minimal-state",
      title: "Find the minimal state",
      difficulty: "easy",
      language: "text",
      prompt: `A product search page shows: the search text, a "only in stock" checkbox, the full product list (from props), the filtered list, the number of results, and whether the "Clear" button is enabled (it is enabled when the search text is not empty). Which of these should be **state**, which **props**, and which **derived**?`,
      requirements: ["Classify all six", "Justify each derived value"],
      hints: ["Ask three questions of each value: does it change over time? Is it passed in from a parent?", "If it can be computed from other state or props (filtering, counting, comparing), it is derived."],
      checklist: [
        "State: search text and the in-stock checkbox",
        "Props: the full product list",
        "Derived: filtered list (from products + search + checkbox)",
        "Derived: result count (`filtered.length`)",
        "Derived: clear-button enabled (`search !== \"\"`)",
      ],
      solution: "State: `query`, `inStockOnly`. Props: `products`. Derived: `filtered = products.filter(...)`, `count = filtered.length`, `canClear = query.length > 0`.",
      explanation: "Only values that change through user interaction and cannot be computed belong in state. Everything else is recomputed on each render, so it is always consistent.",
    },
  ],

  quiz: [
    {
      id: "q-log-after-set",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`count` is 0. What is logged when the button is clicked?",
      code: { language: "tsx", code: `<button onClick={() => {\n  setCount(count + 1);\n  console.log(count);\n}}>+</button>` },
      options: ["0", "1", "undefined", "It depends on timing"],
      answer: 0,
      explanation: "`count` is a snapshot for this render. The setter affects the next render only.",
    },
    {
      id: "q-three-sets",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`n` starts at 0. What is `n` after one click?",
      code: { language: "tsx", code: `onClick={() => {\n  setN(n + 5);\n  setN((x) => x + 1);\n  setN(n + 1);\n}}` },
      options: ["1", "6", "7", "2"],
      answer: 0,
      explanation: "Queue: replace with 5, then 5 + 1 = 6, then replace with `n + 1` which is `0 + 1` = 1.",
    },
    {
      id: "q-batching",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In React 18+, two state updates inside a `setTimeout` callback cause two separate renders.",
      answer: false,
      explanation: "Automatic batching applies everywhere since React 18 with `createRoot`. Before 18, they would have caused two renders.",
    },
    {
      id: "q-local-var",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does this counter always show 0?",
      code: { language: "tsx", code: `function Counter() {\n  let count = 0;\n  return <button onClick={() => count++}>{count}</button>;\n}` },
      options: [
        "`count++` is invalid in arrow functions",
        "Local variables reset every render and changing them does not trigger a render",
        "Buttons cannot display numbers",
        "`onClick` must be a named function",
      ],
      answer: 1,
      explanation: "Use `useState` to persist the value and trigger re-renders.",
    },
    {
      id: "q-derived",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A task-list app stores `tasks` in state. Which of these should be **derived** rather than stored? (Select all that apply)",
      options: ["Number of incomplete tasks", "The text in the 'new todo' input", "Whether the 'Clear completed' button is visible", "The list filtered by the current filter tab"],
      answers: [0, 2, 3],
      optionNotes: [null, "The input text changes through typing and cannot be computed: it is state.", null, null],
      explanation: "Counts, visibility flags and filtered views can be computed from `tasks` and the filter; storing them risks inconsistency.",
    },
    {
      id: "q-updater-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "A function passed to a state setter, such as `c => c + 1`, is called an ____ function.",
      accepted: ["updater", "update", "updater function"],
      explanation: "Updater functions receive the pending state and return the next state.",
    },
  ],

  recap: [
    "State is per-instance memory stored by React; changing it via the setter triggers a re-render.",
    "Inside a render, state is a constant snapshot; handlers and timeouts see their render's values.",
    "Setters queue updates: values replace, updater functions compute from the pending state.",
    "React batches updates into one render; since React 18 this is automatic everywhere.",
    "Keep state minimal and derive the rest during render.",
    "Hooks are matched to their state by call order, so call them unconditionally at the top level.",
  ],

  flashcards: [
    { id: "fc-snapshot", kind: "concept", front: "Why does `console.log(count)` after `setCount(5)` print the old value?", back: "State is a snapshot for the current render; the setter only affects the next render." },
    { id: "fc-updater", kind: "syntax", front: "How do you increment three times in one handler?", back: "`setCount(c => c + 1)` three times: updaters receive the pending value." },
    { id: "fc-batching", kind: "definition", front: "What is automatic batching?", back: "React combines multiple state updates into one re-render. Since React 18 this works in handlers, promises, timeouts and native events." },
    { id: "fc-minimal", kind: "mistake", front: "Should `filteredItems` be state?", back: "No: derive it from the items and the filter during render." },
    { id: "fc-object-is", kind: "interview", front: "Why does `items.push(x); setItems(items)` not re-render?", back: "Same reference: `Object.is` says nothing changed, so React bails out. Create a new array." },
  ],

  references: [
    { label: "react.dev: State: A Component's Memory", url: "https://react.dev/learn/state-a-components-memory" },
    { label: "react.dev: State as a Snapshot", url: "https://react.dev/learn/state-as-a-snapshot" },
    { label: "react.dev: Queueing a Series of State Updates", url: "https://react.dev/learn/queueing-a-series-of-state-updates" },
    { label: "React 18: Automatic batching", url: "https://react.dev/blog/2022/03/29/react-v18#new-feature-automatic-batching" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Event handling                                                    */
/* -------------------------------------------------------------------------- */

const eventHandling: Lesson = {
  slug: "event-handling",
  title: "Event Handling: Handlers, Synthetic Events and Propagation",
  level: "beginner",
  minutes: 30,
  summary: "Attach event handlers correctly, pass them down as props, understand React's synthetic events and root-level delegation, and control propagation and default behaviour.",
  objectives: [
    "Pass event handlers without accidentally calling them during render",
    "Define handler props and name them by convention",
    "Explain synthetic events and event delegation in React 17+",
    "Use `stopPropagation`, `preventDefault` and capture-phase handlers correctly",
  ],
  keyConcepts: ["onClick / onChange", "Passing vs calling", "Handler props", "SyntheticEvent", "Event delegation at the root", "Bubbling and capture", "stopPropagation", "preventDefault"],

  what: `An **event handler** is a function React calls in response to a user interaction: clicking, typing, submitting, hovering, focusing. You attach it with a camelCase prop on a built-in element:

\`\`\`tsx
<button onClick={handleClick}>Save</button>
\`\`\`

React passes the handler a **synthetic event**: a cross-browser wrapper around the native DOM event with the same interface (\`target\`, \`preventDefault()\`, \`stopPropagation()\`), plus \`nativeEvent\` for the underlying event. Event handlers are the main place where your app *does things*: update state, send requests, navigate.`,

  why: `Rendering must be pure, so side effects need a home. Event handlers are that home: they run in response to a specific interaction, not during render, so they can freely call APIs, update state and log analytics.

React's event system also smooths over browser differences and makes events work consistently across the tree, including through portals. Knowing how it works (delegation, bubbling, which events bubble in React but not in the DOM) prevents production bugs such as a modal that closes when you click inside it, a form that reloads the page, or a click handler that fires twice.`,

  how: `1. When the root is created, React attaches **one listener per event type** to the **root container** (event delegation), for both the capture and bubble phases.
2. A user clicks a button. The native event bubbles up to the root container.
3. React finds the fiber for the event target and collects the \`onClickCapture\` and \`onClick\` handlers along the path from the root to the target.
4. It creates a \`SyntheticEvent\` and calls the **capture** handlers top-down, then the **bubble** handlers bottom-up, stopping if a handler calls \`e.stopPropagation()\`.
5. State updates made in the handlers are **batched** and rendered once after the handlers finish. Discrete events like clicks and key presses get the highest priority.

Since **React 17**, the listeners are attached to the root container instead of \`document\`, which lets multiple React versions coexist on one page and makes \`e.stopPropagation()\` in React interact predictably with non-React listeners on \`document\`.`,

  subtopics: [
    {
      title: "Pass a function, do not call it",
      body: `The prop needs a **function value**. \`onClick={handleClick}\` passes the function; \`onClick={handleClick()}\` **calls it during render** and passes its return value. If the function sets state, that causes an infinite render loop ("Too many re-renders").

To pass arguments, wrap the call in an arrow function: \`onClick={() => remove(item.id)}\`.`,
      code: {
        language: "tsx",
        code: `function TodoItem({ todo, onRemove }: { todo: Todo; onRemove: (id: string) => void }) {
  function handleClick() {
    onRemove(todo.id);
  }
  return (
    <li>
      {todo.text}
      <button onClick={handleClick}>Remove</button>          {/* ✅ passes the function */}
      <button onClick={() => onRemove(todo.id)}>×</button>  {/* ✅ inline arrow with argument */}
      {/* <button onClick={onRemove(todo.id)}>×</button>     ❌ calls it during render */}
    </li>
  );
}`,
      },
    },
    {
      title: "Handlers as props and naming conventions",
      body: `Built-in elements only understand browser event names (\`onClick\`, \`onChange\`, \`onSubmit\`). Your own components can define **any** handler prop names that describe *application* events: \`onPlayMovie\`, \`onAddToCart\`, \`onSelect\`.

Convention: props start with \`on\` (\`onSave\`), and the functions that handle them start with \`handle\` (\`handleSave\`). The child decides *when* the event happens; the parent decides *what* happens. This is how data flows back up a one-way tree.`,
      code: {
        language: "tsx",
        code: `function Toolbar({ onPlay, onUpload }: { onPlay: () => void; onUpload: () => void }) {
  return (
    <div>
      <button onClick={onPlay}>Play</button>
      <button onClick={onUpload}>Upload</button>
    </div>
  );
}

function App() {
  const handlePlay = () => player.play();
  const handleUpload = () => uploader.open();
  return <Toolbar onPlay={handlePlay} onUpload={handleUpload} />;
}`,
      },
    },
    {
      title: "Propagation: bubbling, capture and stopPropagation",
      body: `Like DOM events, React events **bubble**: a click on a button inside a \`<div onClick>\` runs the button's handler, then the div's. Calling \`e.stopPropagation()\` prevents ancestors' handlers from running.

Add \`Capture\` to the name (\`onClickCapture\`) to run a handler in the **capture** phase, top-down before any bubble handler. This is useful for analytics or for intercepting events before children handle them.

Differences from the DOM worth knowing:

- In React, every event bubbles except \`onScroll\` (which stopped bubbling in React 17, matching browsers).
- \`onFocus\`/\`onBlur\` in React bubble (they use \`focusin\`/\`focusout\` under the hood since React 17).
- \`onChange\` on inputs fires on **every keystroke** (like the DOM \`input\` event), not on blur.
- Events propagate through the **React tree**, so an event inside a portal bubbles to the portal's React parent even though its DOM node lives elsewhere.`,
    },
    {
      title: "Preventing default browser behaviour",
      body: `Some events have built-in browser behaviour: submitting a form reloads the page, clicking a link navigates, pressing Space scrolls. Call \`e.preventDefault()\` to stop it. Unlike old HTML handlers, **returning \`false\` from a React handler does nothing**.

\`stopPropagation\` and \`preventDefault\` are unrelated: one stops other handlers, the other stops the browser default.

> [!NOTE]
> React 19 form **Actions** (\`<form action={fn}>\`) handle submission without \`preventDefault\`; React intercepts the submit for you. See the Forms module.`,
      code: {
        language: "tsx",
        code: `function SearchForm({ onSearch }: { onSearch: (q: string) => void }) {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); // stop the full-page reload
    const data = new FormData(e.currentTarget);
    onSearch(String(data.get("q") ?? ""));
  }
  return (
    <form onSubmit={handleSubmit}>
      <input name="q" />
      <button>Search</button>
    </form>
  );
}`,
      },
    },
  ],

  syntax: {
    body: "Typed handlers in TypeScript. Use the event type that matches the element; `currentTarget` is typed as the element the handler is attached to, `target` as whatever was actually clicked.",
    code: {
      language: "tsx",
      code: `function Examples() {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    console.log(e.currentTarget.name, e.clientX);
  };
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    console.log(e.target.value);
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
  };
  return (
    <div onClickCapture={() => console.log("capture phase first")}>
      <button name="save" onClick={handleClick}>Save</button>
      <input onChange={handleChange} onKeyDown={handleKeyDown} />
    </div>
  );
}`,
    },
  },

  examples: [
    {
      id: "pass-vs-call",
      title: "Passing a handler vs calling it during render",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const calls = [];
function handleClick() {
  calls.push("clicked");
}

// Simulate rendering <button onClick={...}> and later a user click.
function renderButton(onClick) {
  return { type: "button", props: { onClick } };
}

const good = renderButton(handleClick);   // onClick={handleClick}
const bad = renderButton(handleClick());  // onClick={handleClick()}

console.log("calls after render:", calls.length);
console.log("good handler is a", typeof good.props.onClick);
console.log("bad handler is", bad.props.onClick);
good.props.onClick();
console.log("calls after click:", calls.length);`,
      expectedOutput: `calls after render: 1
good handler is a function
bad handler is undefined
calls after click: 2`,
      explanation: "`handleClick()` executes immediately while rendering and passes its return value (`undefined`) as the handler, so clicking does nothing. If the function had called a state setter, it would have triggered another render, which calls it again: an infinite loop.",
    },
    {
      id: "propagation-model",
      title: "Capture, bubble and stopPropagation along a path",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// The path from the root down to the clicked element.
const path = [
  { name: "App", onClickCapture: () => log("App capture"), onClick: () => log("App bubble") },
  { name: "Card", onClick: (e) => { log("Card bubble"); } },
  { name: "Button", onClick: (e) => { log("Button bubble"); e.stopPropagation(); } },
];

const out = [];
function log(msg) { out.push(msg); }

function dispatch(path) {
  const event = { stopped: false, stopPropagation() { this.stopped = true; } };
  for (const node of path) {               // capture: root → target
    if (event.stopped) break;
    node.onClickCapture?.(event);
  }
  for (const node of [...path].reverse()) { // bubble: target → root
    if (event.stopped) break;
    node.onClick?.(event);
  }
}

dispatch(path);
console.log(out.join(" → "));`,
      expectedOutput: `App capture → Button bubble`,
      explanation: "Capture handlers run first from the root down, then bubble handlers from the target up. `stopPropagation` in the button stops the bubble before `Card` and `App` see it. Capture handlers that already ran are not undone, which is why analytics often use `onClickCapture`.",
    },
    {
      id: "delegation-model",
      title: "Event delegation: one listener at the root",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// React attaches one native listener per event type to the root container
// and routes events to handlers using the component tree.
function createRootListener(tree) {
  const parents = new Map();
  (function index(node, parent) {
    parents.set(node.id, parent);
    (node.children ?? []).forEach((c) => index(c, node));
  })(tree, null);

  const byId = new Map();
  (function collect(node) { byId.set(node.id, node); (node.children ?? []).forEach(collect); })(tree);

  return function onNativeClick(targetId) {
    const fired = [];
    let node = byId.get(targetId);
    while (node) {                    // walk up the React tree (bubble)
      if (node.onClick) fired.push(node.onClick());
      node = parents.get(node.id);
    }
    return fired;
  };
}

const tree = {
  id: "root",
  children: [
    { id: "list", onClick: () => "list", children: [
      { id: "item-1", onClick: () => "item-1" },
      { id: "item-2" },
    ] },
  ],
};

const listener = createRootListener(tree);
console.log(listener("item-1"));
console.log(listener("item-2"));`,
      expectedOutput: `[ 'item-1', 'list' ]
[ 'list' ]`,
      explanation: "No listener is attached to individual items: the root listener finds the target, walks up the component tree and runs handlers. This keeps memory use flat for long lists and is why portals bubble to their React parent. Since React 17 the listener lives on the root container rather than `document`.",
    },
    {
      id: "real-world-modal",
      title: "Real-world: a modal that closes on backdrop click and Escape",
      level: "real-world",
      language: "tsx",
      filename: "Modal.tsx",
      code: `import type { ReactNode } from "react";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") onClose();
  }

  return (
    // Backdrop: clicking here closes the modal
    <div className="backdrop" onClick={onClose} onKeyDown={handleKeyDown}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="panel"
        // Clicks inside the panel must not reach the backdrop's onClick
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="modal-title">{title}</h2>
        {children}
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}`,
      explanation: "Without `stopPropagation` on the panel, every click inside the dialog would bubble to the backdrop and close it. An alternative that avoids stopping propagation is to check `e.target === e.currentTarget` in the backdrop handler. `onClose` is a handler prop: the modal decides when, the parent decides what. In production also use the native `<dialog>` element or a library for focus trapping.",
    },
  ],

  visualization: {
    id: "react-props-flow",
    caption: "Data flows down as props, events flow up as callbacks. Trigger an event in a leaf component and follow the callback up to the component that owns the state, then watch the new props flow back down.",
  },

  internals: `### Root delegation and priorities

\`createRoot(container)\` calls \`listenToAllSupportedEvents(container)\`, which registers native listeners for every supported event in both phases on the container. When a native event fires, React's dispatcher finds the closest fiber for \`event.target\` (stored on DOM nodes under an internal key), accumulates the listeners from fibers on the path, and dispatches them with a SyntheticEvent.

Each event type maps to a **priority**: *discrete* events (click, keydown, input) get the highest (\`SyncLane\`), *continuous* events (mousemove, scroll) a lower one. Updates scheduled from discrete events are flushed synchronously at the end of the event, so the UI responds immediately.

### No more event pooling

Before **React 17**, SyntheticEvent objects were **pooled**: reused after the handler returned, with all properties nulled. Reading \`e.target\` inside a \`setTimeout\` or after \`await\` returned \`null\` unless you called \`e.persist()\`. React 17 removed pooling; \`e.persist()\` now does nothing.

### Handlers see the render's snapshot

A handler is a closure created during a particular render. It reads the props and state of that render. This is the same snapshot rule as in State fundamentals, and the root cause of *stale closures* in timers and effects, covered in the useEffect lessons.`,

  mistakes: [
    {
      title: "Calling the handler while rendering",
      explanation: "`onClick={setOpen(true)}` runs during render, sets state, re-renders, runs again… React throws \"Too many re-renders\".",
      wrong: { language: "tsx", code: `<button onClick={setOpen(true)}>Open</button>` },
      right: { language: "tsx", code: `<button onClick={() => setOpen(true)}>Open</button>` },
    },
    {
      title: "Returning false to prevent default",
      explanation: "In inline HTML handlers `return false` prevented the default. React ignores the return value; the form still submits and reloads the page.",
      wrong: { language: "tsx", code: `<form onSubmit={() => { save(); return false; }}>` },
      right: { language: "tsx", code: `<form onSubmit={(e) => { e.preventDefault(); save(); }}>` },
    },
    {
      title: "Using `e.target` when you mean `e.currentTarget`",
      explanation: "`target` is the innermost element that was clicked (perhaps an icon `<svg>` inside the button); `currentTarget` is the element the handler is attached to. Reading `e.target.name` from a button with an icon returns `undefined` when the icon is clicked.",
      wrong: { language: "tsx", code: `<button name="delete" onClick={(e) => remove((e.target as HTMLButtonElement).name)}>
  <TrashIcon />
</button>` },
      right: { language: "tsx", code: `<button name="delete" onClick={(e) => remove(e.currentTarget.name)}>
  <TrashIcon />
</button>` },
    },
    {
      title: "Stopping propagation everywhere",
      explanation: "Calling `stopPropagation` liberally breaks parent behaviours such as analytics, dropdown \"click outside\" detection and keyboard shortcuts. Prefer checking `e.target === e.currentTarget`, or handle the concern in the capture phase.",
    },
  ],

  bestPractices: [
    "Name handler props `onX` and handler functions `handleX`; describe app intent (`onAddToCart`), not DOM mechanics.",
    "Keep side effects in event handlers rather than effects whenever they are caused by a specific interaction.",
    "Use `e.currentTarget` for the element you attached to; use semantic elements (`<button>`, `<form>`) so keyboard and screen-reader users trigger the same handlers.",
    "Use `preventDefault` for forms and links you handle yourself; prefer React 19 form actions for submissions.",
    "Avoid `stopPropagation` unless you own the whole subtree's behaviour; it hides events from ancestors.",
  ],

  interview: [
    {
      question: "What is a SyntheticEvent?",
      answer: "React's cross-browser wrapper around native events with the standard interface (`target`, `currentTarget`, `preventDefault`, `stopPropagation`, `nativeEvent`). React creates it when dispatching an event to handlers collected from the fiber tree. Since React 17 it is no longer pooled, so it can be used asynchronously.",
      level: "beginner",
    },
    {
      question: "How does React attach event listeners, and what changed in React 17?",
      answer: "React uses event delegation: it registers one native listener per event type (capture and bubble) on a single node and dispatches to component handlers by walking the fiber tree. Up to React 16 the node was `document`; since React 17 it is the root container, which allows multiple React roots/versions on one page and makes interaction with non-React listeners predictable.",
      level: "intermediate",
    },
    {
      question: "Why should side effects go in event handlers rather than effects when possible?",
      answer: "Event handlers run in response to a specific interaction, exactly once, with full knowledge of what happened. Effects run after rendering because something changed, which makes it easy to fire duplicate requests (Strict Mode, re-renders) or lose the cause. If something happens *because the user did X*, put it in X's handler.",
      level: "intermediate",
    },
    {
      question: "Does an event inside a portal bubble to its DOM parent or its React parent?",
      answer: "Its React parent. React dispatches along the component tree, so `onClick` on a component that renders a portal receives clicks from the portal content even though that DOM lives elsewhere (e.g. `document.body`).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dispatch-phases",
      title: "Simulate capture and bubble with stopPropagation",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`dispatch(path)\` where \`path\` is an array of nodes from the root to the target. Each node has a \`name\` and may have \`capture\` and \`bubble\` handlers. Handlers receive an event object with a \`stopPropagation()\` method. Run all \`capture\` handlers root → target, then all \`bubble\` handlers target → root. Once any handler calls \`stopPropagation()\`, no further handlers run (in either phase). Return an array of \`"<name>:capture"\` / \`"<name>:bubble"\` strings for every handler that ran, in order.`,
      requirements: ["Capture phase top-down", "Bubble phase bottom-up", "stopPropagation stops all subsequent handlers", "Return the log of handlers that ran"],
      input: `dispatch([{ name: "a", capture() {}, bubble() {} }, { name: "b", bubble() {} }])`,
      expectedOutput: `["a:capture", "b:bubble", "a:bubble"]`,
      starter: `function dispatch(path) {
  const ran = [];
  return ran;
}
`,
      hints: [
        "Create `const event = { stopped: false, stopPropagation() { this.stopped = true; } }`.",
        "Loop over `path` for capture and over `[...path].reverse()` for bubble; check `event.stopped` before each handler.",
      ],
      tests: [
        { description: "full capture then bubble", call: `dispatch([{ name: "a", capture() {}, bubble() {} }, { name: "b", bubble() {} }])`, expected: ["a:capture", "b:bubble", "a:bubble"] },
        { description: "stop in target bubble", call: `dispatch([{ name: "app", bubble() {} }, { name: "btn", bubble(e) { e.stopPropagation(); } }])`, expected: ["btn:bubble"] },
        { description: "stop in capture prevents everything after", call: `dispatch([{ name: "app", capture(e) { e.stopPropagation(); }, bubble() {} }, { name: "btn", capture() {}, bubble() {} }])`, expected: ["app:capture"] },
        { description: "no handlers", call: `dispatch([{ name: "x" }, { name: "y" }])`, expected: [], hidden: true },
      ],
      solution: `function dispatch(path) {
  const ran = [];
  const event = { stopped: false, stopPropagation() { this.stopped = true; } };
  for (const node of path) {
    if (event.stopped) return ran;
    if (node.capture) { node.capture(event); ran.push(node.name + ":capture"); }
  }
  for (const node of [...path].reverse()) {
    if (event.stopped) return ran;
    if (node.bubble) { node.bubble(event); ran.push(node.name + ":bubble"); }
  }
  return ran;
}`,
      explanation: "React's dispatcher collects listeners along the fiber path for the right phase and calls them in order, checking `isPropagationStopped()` between each. The handler that calls `stopPropagation` still completes; only later handlers are skipped.",
    },
    {
      kind: "code",
      id: "keyboard-shortcuts",
      title: "A keyboard shortcut handler",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `handleKeyDown(event, actions)` for a text editor. `event` has `key`, `ctrlKey`, `metaKey` and a `preventDefault()` method. If Ctrl **or** Meta is pressed with `s`, call `event.preventDefault()` and return `actions.save()`. With `z`, prevent default and return `actions.undo()`. For `Escape` (no modifier needed) return `actions.cancel()` without preventing default. Otherwise return `null` and do not prevent default. Treat the key case-insensitively.",
      requirements: ["Support Ctrl and Meta (Cmd)", "Prevent default only for handled shortcuts", "Return the action's result or null"],
      input: `handleKeyDown({ key: "s", ctrlKey: true, metaKey: false, preventDefault() {} }, { save: () => "saved", undo: () => "undone", cancel: () => "cancelled" })`,
      expectedOutput: `"saved"`,
      starter: `function handleKeyDown(event, actions) {
  return null;
}
`,
      hints: ["Compute `const mod = event.ctrlKey || event.metaKey` and `const key = event.key.toLowerCase()`.", "Handle `escape` before the modifier checks."],
      tests: [
        { description: "Ctrl+S saves", call: `handleKeyDown({ key: "s", ctrlKey: true, metaKey: false, preventDefault() {} }, { save: () => "saved", undo: () => "undone", cancel: () => "cancelled" })`, expected: "saved" },
        { description: "Cmd+Z undoes and prevents default", call: `(() => { let prevented = false; const r = handleKeyDown({ key: "Z", ctrlKey: false, metaKey: true, preventDefault() { prevented = true; } }, { save: () => "saved", undo: () => "undone", cancel: () => "cancelled" }); return [r, prevented]; })()`, expected: ["undone", true] },
        { description: "plain s is ignored and not prevented", call: `(() => { let prevented = false; const r = handleKeyDown({ key: "s", ctrlKey: false, metaKey: false, preventDefault() { prevented = true; } }, { save: () => "saved", undo: () => "undone", cancel: () => "cancelled" }); return [r, prevented]; })()`, expected: [null, false] },
        { description: "Escape cancels without preventing", call: `(() => { let prevented = false; const r = handleKeyDown({ key: "Escape", ctrlKey: false, metaKey: false, preventDefault() { prevented = true; } }, { save: () => "saved", undo: () => "undone", cancel: () => "cancelled" }); return [r, prevented]; })()`, expected: ["cancelled", false], hidden: true },
      ],
      solution: `function handleKeyDown(event, actions) {
  const key = event.key.toLowerCase();
  const mod = event.ctrlKey || event.metaKey;
  if (key === "escape") return actions.cancel();
  if (mod && key === "s") {
    event.preventDefault(); // stop the browser's "Save page" dialog
    return actions.save();
  }
  if (mod && key === "z") {
    event.preventDefault();
    return actions.undo();
  }
  return null;
}`,
      explanation: "This is a pure function of the event, which makes it trivial to test outside React. In a component you would write `<textarea onKeyDown={(e) => handleKeyDown(e, actions)} />`. Preventing default only for handled shortcuts keeps normal typing and browser shortcuts working.",
    },
    {
      kind: "self-check",
      id: "fix-dropdown",
      title: "Fix a dropdown that closes immediately",
      difficulty: "medium",
      language: "tsx",
      prompt: `This dropdown closes as soon as an option is clicked, before \`onSelect\` runs with the right value, and sometimes the page reloads. Find all the bugs and fix them.

\`\`\`tsx
function Dropdown({ options, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <form>
      <div onClick={setOpen(false)}>
        <button onClick={() => setOpen(!open)}>Choose</button>
        {open && options.map((o) => (
          <button key={o} onClick={onSelect(o)}>{o}</button>
        ))}
      </div>
    </form>
  );
}
\`\`\``,
      requirements: ["Identify at least three bugs", "Provide a corrected component"],
      hints: ["Look for handlers that are called instead of passed.", "What is the default `type` of a button inside a form?"],
      checklist: [
        "`onClick={setOpen(false)}` is called during render (infinite loop risk); it must be a function",
        "`onClick={onSelect(o)}` calls `onSelect` during render for every option; wrap in an arrow",
        "Buttons inside a `<form>` default to `type=\"submit\"` and reload the page; set `type=\"button\"`",
        "The toggle button's click bubbles to the wrapper `div`, which closes the menu; restructure or stop propagation",
      ],
      solution: `function Dropdown({ options, onSelect }: { options: string[]; onSelect: (o: string) => void }) {
  const [open, setOpen] = useState(false);
  function choose(option: string) {
    onSelect(option);
    setOpen(false);
  }
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>Choose</button>
      {open && (
        <ul role="listbox">
          {options.map((o) => (
            <li key={o}>
              <button type="button" onClick={() => choose(o)}>{o}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}`,
      explanation: "The fixed version passes functions, avoids implicit submits, and removes the wrapper click handler so propagation can no longer close the menu unexpectedly. Closing happens explicitly in `choose`.",
    },
  ],

  quiz: [
    {
      id: "q-call-render",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "What happens with `<button onClick={setCount(count + 1)}>`?",
      options: ["It increments on click", "React throws \"Too many re-renders\"", "Nothing happens", "It increments twice per click"],
      answer: 1,
      explanation: "The setter is called during render, which schedules another render, which calls it again: an infinite loop that React aborts.",
    },
    {
      id: "q-bubble-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The button is clicked. What is logged?",
      code: { language: "tsx", code: `<div onClick={() => console.log("div")} onClickCapture={() => console.log("div capture")}>\n  <button onClick={() => console.log("button")}>Go</button>\n</div>` },
      options: ["button, div", "div capture, button, div", "div, button", "div capture, div, button"],
      answer: 1,
      explanation: "Capture handlers run top-down first, then bubble handlers bottom-up.",
    },
    {
      id: "q-return-false",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Returning `false` from a React `onSubmit` handler prevents the form from submitting.",
      answer: false,
      explanation: "React ignores the return value. Call `e.preventDefault()` explicitly.",
    },
    {
      id: "q-delegation",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Since React 17, where does React attach its native event listeners?",
      options: ["On every element with a handler", "On `document`", "On the root container passed to `createRoot`", "On `window`"],
      answer: 2,
      explanation: "React 17 moved delegation from `document` to the root container.",
    },
    {
      id: "q-current-target",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The event property that always refers to the element the handler is attached to (not the innermost clicked element) is `e.____`.",
      accepted: ["currentTarget"],
      explanation: "`target` is where the event originated; `currentTarget` is the element whose handler is running.",
    },
    {
      id: "q-handler-effects",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A \"Buy\" button must send a purchase request. Where should the request be made?",
      options: ["In the component body", "In a `useEffect` that watches a `clicked` state flag", "In the button's click handler", "In a `useMemo`"],
      answer: 2,
      explanation: "The request is caused by a specific user interaction, so it belongs in that interaction's handler. Routing it through state and an effect adds complexity and risks duplicate requests.",
    },
  ],

  recap: [
    "Pass handler functions (`onClick={fn}`), never call them during render; use arrows to pass arguments.",
    "Custom components define their own `onX` handler props; parents supply `handleX` functions.",
    "Handlers receive SyntheticEvents; pooling was removed in React 17.",
    "React delegates events to the root container (since 17) and dispatches along the fiber tree.",
    "Capture handlers run top-down, then bubble handlers bottom-up; `stopPropagation` stops later handlers.",
    "Use `preventDefault()` (not `return false`) to stop browser defaults; handlers are the right place for side effects.",
  ],

  flashcards: [
    { id: "fc-pass", kind: "mistake", front: "`onClick={save()}` vs `onClick={save}`?", back: "The first calls `save` during render and passes its result; the second passes the function to run on click." },
    { id: "fc-capture", kind: "syntax", front: "How do you handle a click in the capture phase?", back: "`onClickCapture={handler}`: runs top-down before bubble handlers." },
    { id: "fc-delegation", kind: "concept", front: "Where are React's native listeners since v17?", back: "On the root container passed to `createRoot`, not on `document`." },
    { id: "fc-prevent", kind: "syntax", front: "How do you stop a form from reloading the page?", back: "`e.preventDefault()` in `onSubmit`, or use a React 19 form action." },
    { id: "fc-portal", kind: "interview", front: "Do portal events bubble to the DOM parent or React parent?", back: "The React parent: dispatch follows the component tree." },
  ],

  references: [
    { label: "react.dev: Responding to Events", url: "https://react.dev/learn/responding-to-events" },
    { label: "react.dev: Common components (event handler props)", url: "https://react.dev/reference/react-dom/components/common#react-event-object" },
    { label: "React 17 release notes: Changes to event delegation", url: "https://legacy.reactjs.org/blog/2020/08/10/react-v17-rc.html#changes-to-event-delegation" },
    { label: "MDN: Event bubbling and capture", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const stateAndEvents: Module = {
  slug: "state-and-events",
  title: "State and Event Handling",
  level: "beginner",
  introduction: `Static components become interactive when they can remember things and respond to users. This module introduces state (React's per-component memory) and the snapshot model that governs how it updates, then covers event handling: how handlers are attached, how React's delegated synthetic event system dispatches them, and how to control propagation and default behaviour.`,
  objectives: [
    "Add memory to components with `useState` and predict updates using the snapshot model",
    "Queue updates correctly with updater functions and explain batching",
    "Attach handlers, define handler props, and control propagation",
    "Decide what belongs in state versus what should be derived",
  ],
  lessons: [stateFundamentals, eventHandling],
  quiz: [
    {
      id: "m-se-1",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`count` is 0. After one click, what does the screen show and what is alerted?",
      code: { language: "tsx", code: `<button onClick={() => {\n  setCount(count + 1);\n  setTimeout(() => alert(count), 1000);\n}}>{count}</button>` },
      options: ["Screen 1, alert 1", "Screen 1, alert 0", "Screen 0, alert 0", "Screen 0, alert 1"],
      answer: 1,
      explanation: "The re-render shows 1, but the timeout closed over the snapshot where `count` was 0.",
    },
    {
      id: "m-se-2",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Event handlers are a good place for side effects such as sending a request.",
      answer: true,
      explanation: "Handlers run in response to a specific interaction and do not need to be pure.",
    },
    {
      id: "m-se-3",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Clicking an item's delete icon also opens the item's details panel. Which fix is most targeted?",
      code: { language: "tsx", code: `<li onClick={() => openDetails(item.id)}>\n  {item.name}\n  <button onClick={() => remove(item.id)}>🗑</button>\n</li>` },
      options: [
        "Move `onClick` to `onClickCapture` on the `li`",
        "Call `e.stopPropagation()` in the delete button's handler",
        "Call `e.preventDefault()` in the delete button's handler",
        "Use `onMouseDown` instead of `onClick`",
      ],
      answer: 1,
      explanation: "The click bubbles from the button to the `li`. Stopping propagation in the button prevents the parent handler. `preventDefault` only affects browser defaults.",
    },
    {
      id: "m-se-4",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about state updates in React 19 are true? (Select all that apply)",
      options: [
        "Multiple setter calls in one handler cause one re-render",
        "Updates after `await` are batched",
        "The state variable changes immediately after calling the setter",
        "Passing the same object reference to a setter may skip the re-render",
      ],
      answers: [0, 1, 3],
      explanation: "Batching is automatic everywhere since React 18; state is a snapshot; `Object.is` equality allows React to bail out.",
    },
    {
      id: "m-se-5",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The hook that adds state to a function component is ____.",
      accepted: ["useState", "useState()"],
      explanation: "`useState` returns the current value and a setter.",
    },
  ],
  assignment: {
    title: "Interactive quiz widget",
    brief: "Build a multiple-choice quiz component that shows one question at a time, records answers, and shows a score at the end.",
    requirements: [
      "Store only the minimal state: current question index and the selected answers; derive the score and progress",
      "Use updater functions for every update that depends on previous state",
      "Support keyboard shortcuts: keys 1–4 select an option, Enter goes to the next question (with `onKeyDown` on the container)",
      "Pass `onAnswer(questionId, optionIndex)` from the quiz to a `Question` child component as a handler prop",
    ],
    acceptanceCriteria: [
      "Clicking an option inside a clickable card does not trigger the card's handler twice or bubble unexpectedly",
      "Rapid double-clicking Next never skips a question incorrectly (updater functions are used)",
      "No state variable can be computed from another",
    ],
    stretchGoals: ["Add a 30-second timer per question and explain, in a comment, why the timer callback must use an updater function"],
  },
  summary: [
    "State is per-instance memory; the setter queues an update and triggers a re-render.",
    "State is a snapshot per render; use updater functions to build on pending values.",
    "React batches updates automatically (everywhere since React 18).",
    "Handlers are passed, not called; React delegates events at the root and dispatches capture then bubble.",
  ],
};

export default stateAndEvents;
