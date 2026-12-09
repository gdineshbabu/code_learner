import type { Lesson, Module } from "@/types/content";
import useReducerLesson from "../lessons/state-hooks/usereducer";

/* -------------------------------------------------------------------------- */
/* Lesson 1: useState in depth                                                */
/* -------------------------------------------------------------------------- */

const useStateInDepth: Lesson = {
  slug: "usestate-in-depth",
  title: "useState in Depth: Initialisers, Update Queues and the Rules of Hooks",
  level: "intermediate",
  minutes: 35,
  summary: "Go beyond the basics of useState: lazy initialisers, how queued updates are processed, the Object.is bail-out, where state is stored and why hooks must be called in the same order.",
  objectives: [
    "Use lazy initialisers to avoid repeating expensive initial work",
    "Predict the result of several queued updates mixing values and updater functions",
    "Explain the Object.is bail-out and why mutating state does not re-render",
    "Explain how React stores hook state by call order and why the Rules of Hooks exist",
  ],
  keyConcepts: ["Lazy initialiser", "Updater function", "Update queue", "Object.is bail-out", "Stable setter identity", "Hook call order", "Rules of Hooks", "State and tree position"],

  what: `\`useState\` declares a **state variable**: a value React remembers between renders of a component instance, plus a **setter** that asks React to re-render with a new value.

\`\`\`tsx
const [value, setValue] = useState(initialState);
\`\`\`

In *State fundamentals* (State and events module) you saw that state is a **snapshot** for each render and that updates are batched. This lesson looks under the hood: how React decides the initial value, how it processes several \`setValue\` calls in a row, when it skips a render entirely, and how a function with no visible storage "remembers" anything at all.`,

  why: `Most real \`useState\` bugs come from misunderstanding those mechanics:

- Counters that increase by 1 instead of 3 because three \`setCount(count + 1)\` calls all read the same snapshot.
- Expensive initial work (parsing \`localStorage\`, building a large index) repeated on **every** render instead of once.
- A list that does not update because the code mutated the array and passed the same reference back.
- "Rendered more hooks than during the previous render" errors from a hook inside an \`if\`.
- State that unexpectedly resets, or unexpectedly survives, when the component moves in the tree.

Knowing the model turns these from mysteries into predictable behaviour.`,

  how: `Each component instance in React's tree has an internal node called a **fiber**. A fiber keeps a **linked list of hooks** in the order they were called during render. The first \`useState\` call reads hook #1, the second reads hook #2, and so on. React has no other way to know which \`useState\` is which: there are no names or keys, only **call order**.

Calling the setter does not change the current variable. It:

1. Appends an **update** (either a value or an updater function) to that hook's **queue**.
2. Schedules a re-render of the component (batched with other updates from the same event).

On the next render, \`useState\` walks the queue in order, starting from the last committed state: a plain value **replaces** the state, an updater function \`fn\` is called as \`state = fn(state)\`. The result is returned as the new snapshot.

If the new state is identical to the current one by **\`Object.is\`**, React may skip rendering the component and its children (the **bail-out**).`,

  subtopics: [
    {
      title: "Lazy initialisers",
      body: `The argument to \`useState\` is used **only on the first render**, but the expression is still *evaluated* on every render. \`useState(parseLargeJson(raw))\` parses on every render and throws the result away.

Pass a **function** instead: \`useState(() => parseLargeJson(raw))\`. React calls it once, on mount. Note: pass the function itself, not its result. In Strict Mode development builds React calls initialisers twice to help you find impurities, so they must be pure.`,
      code: {
        language: "tsx",
        code: `// ❌ createInitialTodos() runs on every render
const [todos, setTodos] = useState(createInitialTodos());

// ✅ runs once, when the component mounts
const [todos, setTodos] = useState(createInitialTodos);
const [draft, setDraft] = useState(() => localStorage.getItem("draft") ?? "");`,
      },
    },
    {
      title: "Updater functions and the update queue",
      body: `\`setCount(count + 1)\` enqueues the *value* computed from this render's snapshot. \`setCount(c => c + 1)\` enqueues a *function* that React applies to whatever the state is at that point in the queue.

| Queue (count starts at 0) | Result |
|---|---|
| \`setCount(count + 1)\` ×3 | 1 |
| \`setCount(c => c + 1)\` ×3 | 3 |
| \`setCount(count + 5)\`, \`setCount(c => c + 1)\` | 6 |
| \`setCount(c => c + 1)\`, \`setCount(42)\` | 42 |

Use an updater whenever the next state depends on the previous one and several updates may be queued, or in callbacks that might see a stale snapshot (timers, subscriptions, effects). Name the parameter after the state (\`c\`, \`prevItems\`) and keep updaters **pure**: React may call them twice in Strict Mode.`,
    },
    {
      title: "The Object.is bail-out and setter identity",
      body: `If you call the setter with a value that is \`Object.is\`-equal to the current state, React bails out: children are not re-rendered and effects do not run. (React may still call the component function once before discovering this; it does not commit anything.)

That is why **mutating** an object and passing the same reference back does nothing visible: \`Object.is(sameObject, sameObject)\` is true. Always create a new object or array (next lesson).

The **setter function itself is stable**: React returns the same \`setValue\` on every render. It is safe to omit it from effect dependency arrays and to pass it to memoised children.`,
    },
    {
      title: "Rules of Hooks and why they exist",
      body: `1. Call hooks **only at the top level** of a component or custom hook: not inside conditions, loops, nested functions, or after an early return.
2. Call hooks **only from React functions** (components and custom hooks), not from ordinary functions or class components.

Because state is matched to \`useState\` calls by **position in the hook list**, a hook that is skipped on one render shifts every hook after it: hook #2 would read hook #3's state. React detects some of these mismatches at runtime ("Rendered fewer hooks than expected") and \`eslint-plugin-react-hooks\` catches them statically. \`use()\` is the one documented exception: it may be called conditionally.`,
      code: {
        language: "tsx",
        code: `function Profile({ user }) {
  if (!user) return null;               // early return BEFORE a hook…
  const [tab, setTab] = useState("posts"); // ❌ hook count differs between renders

  // ✅ call hooks first, branch afterwards
}`,
      },
    },
    {
      title: "State belongs to a position in the tree",
      body: `State is attached to the **fiber at a position** in the render tree, not to the component function or the JSX variable. React keeps state as long as the same component type renders at the same position. It **destroys** state when:

- a different component type renders at that position (\`<Counter>\` → \`<p>\`),
- the component is removed from the tree,
- its **\`key\`** changes.

Changing a \`key\` is the idiomatic way to **reset** state deliberately, e.g. \`<ChatPanel key={contactId} />\` gives each contact a fresh draft. The details of how positions are compared belong to reconciliation (part B).`,
    },
  ],

  syntax: {
    body: "All the shapes of `useState` you will use in practice:",
    code: {
      language: "tsx",
      code: `import { useState } from "react";

function Example({ initialQuery }: { initialQuery: string }) {
  const [count, setCount] = useState(0);                          // primitive
  const [query, setQuery] = useState(initialQuery);               // seeded from a prop (only used once)
  const [user, setUser] = useState<User | null>(null);            // explicit generic for unions
  const [rows, setRows] = useState(() => buildRows(10_000));      // lazy initialiser

  setCount(5);                                                    // replace
  setCount((c) => c + 1);                                         // updater (reads queued state)
  setUser((u) => (u ? { ...u, name: "Ada" } : u));                // immutable object update
  return null;
}`,
    },
  },

  examples: [
    {
      id: "queue-processing",
      title: "Processing an update queue",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// How React reduces a hook's queue on the next render.
function processQueue(baseState, queue) {
  return queue.reduce(
    (state, action) => (typeof action === "function" ? action(state) : action),
    baseState,
  );
}

const count = 0; // this render's snapshot

console.log(processQueue(count, [count + 1, count + 1, count + 1]));
console.log(processQueue(count, [(c) => c + 1, (c) => c + 1, (c) => c + 1]));
console.log(processQueue(count, [count + 5, (c) => c + 1]));
console.log(processQueue(count, [(c) => c + 1, 42]));`,
      expectedOutput: `1
3
6
42`,
      explanation: "A queued *value* was computed from the snapshot when the handler ran, so three `count + 1` values are all `1`. A queued *function* receives the result of the previous entry. Mixing both behaves exactly like the table in the subtopic: values replace, functions transform.",
    },
    {
      id: "mini-usestate",
      title: "Building a tiny useState: call order and batching",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createRoot(Component) {
  const hooks = [];      // the fiber's hook list, matched by call order
  let cursor = 0;
  let scheduled = false;
  let renderCount = 0;

  function useState(initial) {
    const i = cursor++;
    if (i === hooks.length) {
      // first render: create the hook (lazy initialiser supported)
      const hook = { state: typeof initial === "function" ? initial() : initial, queue: [] };
      hook.setState = (action) => {            // created once: stable identity
        hook.queue.push(action);
        if (!scheduled) {                      // batch: one render per tick
          scheduled = true;
          queueMicrotask(render);
        }
      };
      hooks.push(hook);
    }
    const hook = hooks[i];
    for (const action of hook.queue) {
      hook.state = typeof action === "function" ? action(hook.state) : action;
    }
    hook.queue = [];
    return [hook.state, hook.setState];
  }

  function render() {
    scheduled = false;
    cursor = 0;
    renderCount++;
    Component(useState, renderCount);
  }
  return { render };
}

let handlers;
function Counter(useState, n) {
  const [count, setCount] = useState(0);
  const [label, setLabel] = useState(() => "clicks");
  console.log("render " + n + ": " + label + " = " + count);
  handlers = { setCount, setLabel };
}

createRoot(Counter).render();
const firstSetter = handlers.setCount;

// One "event" with three updates → one render
handlers.setCount((c) => c + 1);
handlers.setCount((c) => c + 1);
handlers.setLabel("taps");
await Promise.resolve();

console.log("setter is stable:", firstSetter === handlers.setCount);`,
      expectedOutput: `render 1: clicks = 0
render 2: taps = 2
setter is stable: true`,
      explanation: "The hooks array is indexed purely by call order, which is why hooks must run unconditionally. Setters push to a queue and schedule a single microtask render, so three updates produce one re-render (React's automatic batching works on the same principle, scheduling via its own scheduler). The setter is created once per hook, so its identity is stable across renders, just like React's.",
    },
    {
      id: "bailout",
      title: "Object.is bail-out: why mutation does not re-render",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function makeStateCell(initial) {
  let state = initial;
  let renders = 0;
  return {
    get: () => state,
    set(action) {
      const next = typeof action === "function" ? action(state) : action;
      if (Object.is(next, state)) {
        console.log("bail out (same reference)");
        return;
      }
      state = next;
      renders++;
      console.log("render " + renders + ": " + JSON.stringify(state));
    },
  };
}

const cell = makeStateCell({ items: ["a"] });

const current = cell.get();
current.items.push("b");          // mutation...
cell.set(current);                // ...same object: React skips the render

cell.set((prev) => ({ ...prev, items: [...prev.items, "c"] })); // new object
cell.set((prev) => prev);         // returning prev also bails out
cell.set(NaN);
cell.set(NaN);                    // Object.is(NaN, NaN) is true`,
      expectedOutput: `bail out (same reference)
render 1: {"items":["a","b","c"]}
bail out (same reference)
render 2: null
bail out (same reference)`,
      explanation: "React compares old and new state with `Object.is`. The mutated object is the same reference, so React bails out and the screen keeps showing `[\"a\"]` even though the data now contains `\"b\"`. That hidden mutation then appears unexpectedly at the next real update. `JSON.stringify(NaN)` prints `null`; the point is that the second `NaN` is treated as unchanged, unlike `===`.",
    },
    {
      id: "reset-with-key",
      title: "Resetting state with a key",
      level: "advanced",
      language: "tsx",
      code: `import { useState } from "react";

function ChatPanel({ contact }: { contact: Contact }) {
  const [draft, setDraft] = useState("");
  return (
    <section>
      <h2>Chat with {contact.name}</h2>
      <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />
      <button onClick={() => send(contact.email, draft)}>Send</button>
    </section>
  );
}

export function Messenger({ contacts }: { contacts: Contact[] }) {
  const [selected, setSelected] = useState(contacts[0]);
  return (
    <>
      <ContactList contacts={contacts} onSelect={setSelected} />
      {/* Without key, the draft typed for Alice would stay when switching to Bob. */}
      <ChatPanel key={selected.id} contact={selected} />
    </>
  );
}`,
      explanation: "`ChatPanel` always renders at the same position, so without a key React would preserve its `draft` across contacts. A different `key` tells React it is a different instance: the old fiber (and its state) is destroyed and a fresh one is mounted. This replaces fragile \"reset state in an effect when the prop changes\" code.",
    },
    {
      id: "persisted-state",
      title: "Real-world: state initialised from storage, updated safely",
      level: "real-world",
      language: "tsx",
      code: `import { useEffect, useState } from "react";

type Prefs = { density: "comfortable" | "compact"; showArchived: boolean };
const DEFAULTS: Prefs = { density: "comfortable", showArchived: false };

function readPrefs(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("prefs") ?? "{}") };
  } catch {
    return DEFAULTS; // corrupted JSON must not crash the app
  }
}

export function usePrefs() {
  const [prefs, setPrefs] = useState(readPrefs); // lazy: read storage once

  useEffect(() => {
    localStorage.setItem("prefs", JSON.stringify(prefs));
  }, [prefs]);

  const toggleArchived = () => setPrefs((p) => ({ ...p, showArchived: !p.showArchived })); // updater
  const setDensity = (density: Prefs["density"]) => setPrefs((p) => ({ ...p, density }));

  return { prefs, toggleArchived, setDensity };
}`,
      explanation: "`useState(readPrefs)` passes the function, so storage is read and parsed only on mount. Updates use updater functions and spread to create new objects, so rapid toggles never lose updates and the bail-out works correctly. Persistence is an effect because writing to storage is a side effect (effects are covered in the Effects module). In server-rendered apps, read storage after hydration instead to avoid mismatches.",
    },
  ],

  visualization: {
    id: "react-state-updates",
    caption: "Queue several updates in one event, mixing plain values and updater functions. Watch the queue being processed in order during the next render, and notice that only one re-render happens for the whole batch.",
  },

  internals: `### Hooks live on the fiber

Each fiber has a \`memoizedState\` field pointing to the **first hook** of a singly linked list. Each hook object stores \`memoizedState\` (its current value), a \`queue\` of pending updates and \`next\`. During render React keeps a pointer to the "work-in-progress hook" and advances it on every hook call. On mount it *creates* hooks; on update it *clones* them from the current fiber in the same order. A different call order makes React read the wrong hook, which is exactly what the Rules of Hooks prevent.

React uses different dispatcher objects for mount (\`HooksDispatcherOnMount\`) and update (\`HooksDispatcherOnUpdate\`). That is why the initial-state argument is ignored after mount: the update dispatcher never looks at it.

### The update queue

Calling the setter creates an update \`{ action, lane, next }\` and appends it to a circular pending queue, then schedules work on the root with a priority **lane** (a click gets a higher-priority lane than a transition). On render, updates with sufficient priority are applied in order; lower-priority ones are kept for a later pass, with React rebasing so that the final result is as if all updates were applied in insertion order.

### Eager bail-out

When the fiber has no other pending work, React computes the new state *eagerly* inside the setter and, if \`Object.is\` says it is unchanged, does not schedule a render at all. Otherwise the comparison happens during render, and an unchanged result lets React bail out of the children. Batching itself (including the pre-18 difference where updates outside React event handlers were not batched) is covered in part B.`,

  mistakes: [
    {
      title: "Calling the initialiser instead of passing it",
      explanation: "`useState(expensive())` runs `expensive` on every render even though only the first result is used. Pass the function reference or an arrow function.",
      wrong: { language: "tsx", code: `const [index, setIndex] = useState(buildSearchIndex(documents));` },
      right: { language: "tsx", code: `const [index, setIndex] = useState(() => buildSearchIndex(documents));` },
    },
    {
      title: "Several dependent updates using the snapshot",
      explanation: "Each `setScore(score + n)` reads the same snapshot, so only the last one wins. Use updater functions when updates build on each other.",
      wrong: { language: "tsx", code: `function addBonus() {\n  setScore(score + 10);\n  setScore(score + 5); // score ends at +5, not +15\n}` },
      right: { language: "tsx", code: `function addBonus() {\n  setScore((s) => s + 10);\n  setScore((s) => s + 5);\n}` },
    },
    {
      title: "Calling hooks conditionally",
      explanation: "A hook inside a condition or after an early return changes the hook order between renders, so later hooks read the wrong state. Call every hook unconditionally at the top, then branch.",
      wrong: { language: "tsx", code: `function Price({ product }) {\n  if (!product) return null;\n  const [qty, setQty] = useState(1);\n  return <span>{product.price * qty}</span>;\n}` },
      right: { language: "tsx", code: `function Price({ product }) {\n  const [qty, setQty] = useState(1);\n  if (!product) return null;\n  return <span>{product.price * qty}</span>;\n}` },
    },
    {
      title: "Storing a function in state without wrapping it",
      explanation: "`useState(fn)` and `setState(fn)` treat a function as an initialiser/updater and call it. To store a function as the state value, wrap it: `useState(() => fn)` and `setState(() => nextFn)`.",
      wrong: { language: "tsx", code: `const [onSave, setOnSave] = useState(saveDraft); // calls saveDraft()!` },
      right: { language: "tsx", code: `const [onSave, setOnSave] = useState(() => saveDraft); // stores the function` },
    },
  ],

  bestPractices: [
    "Use a lazy initialiser for any non-trivial initial computation or storage read.",
    "Use updater functions when the next state depends on the previous one.",
    "Keep updater functions and initialisers pure; Strict Mode calls them twice to expose side effects.",
    "Never mutate state; always pass a new object or array to the setter.",
    "Use a `key` to reset a component's state deliberately instead of syncing with effects.",
    "Enable `eslint-plugin-react-hooks` (`rules-of-hooks`) in every React project.",
  ],

  interview: [
    {
      question: "How does React know which state belongs to which `useState` call?",
      answer: "By call order. Each component instance's fiber holds a linked list of hook objects, and React advances through it one hook per call during render. There are no names. That is why hooks must be called unconditionally and in the same order on every render.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `setCount(count + 1)` and `setCount(c => c + 1)`?",
      answer: "The first enqueues a value computed from the current render's snapshot; several such calls in one event all compute the same value. The second enqueues an updater function that React applies to the result of the previous queued update, so multiple calls accumulate. Use the updater when the next value depends on the previous one.",
      level: "beginner",
    },
    {
      question: "Why does pushing into a state array and calling `setItems(items)` not update the UI?",
      answer: "React compares the new state with the old using `Object.is`. The mutated array is the same reference, so React bails out of the render. Create a new array (`[...items, x]`) so the identity changes.",
      level: "beginner",
    },
    {
      question: "What does the lazy initialiser form of useState do, and when does it run?",
      answer: "`useState(() => compute())` passes a function that React calls only during the initial mount to obtain the first state; on later renders React's update dispatcher ignores the argument. It avoids re-running expensive work (and allocations) on every render. In development Strict Mode it is called twice to detect impurity.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "simulate-batches",
      title: "Simulate batched renders with bail-out",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`simulate(initial, events)\` that models a state hook. \`initial\` may be a value or a lazy initialiser function. \`events\` is an array of batches; each batch is an array of actions (values or updater functions) queued in one event. Return an array of the state values that were **rendered**: the initial render first, then one entry per batch **unless the batch's result is \`Object.is\`-equal to the current state** (bail-out: no render).`,
      requirements: ["Support a lazy initialiser", "Apply actions in order within a batch", "Skip renders when Object.is says the state is unchanged"],
      input: "simulate(0, [[(c) => c + 1, (c) => c + 1], [2], [(c) => c * 10]])",
      expectedOutput: "[0, 2, 20]",
      starter: `function simulate(initial, events) {
  let state = initial;
  const rendered = [state];
  for (const batch of events) {
    for (const action of batch) {
      state = action;
    }
    rendered.push(state);
  }
  return rendered;
}
`,
      hints: [
        "Resolve the initial value with `typeof initial === \"function\" ? initial() : initial`.",
        "Inside a batch, apply `typeof action === \"function\" ? action(state) : action`.",
        "Compute `next` for the whole batch first, then push only if `!Object.is(next, state)`.",
      ],
      tests: [
        { description: "updaters accumulate, equal value bails out", call: "simulate(0, [[(c) => c + 1, (c) => c + 1], [2], [(c) => c * 10]])", expected: [0, 2, 20] },
        { description: "lazy initialiser", call: "simulate(() => 5, [[(c) => c - 1]])", expected: [5, 4] },
        { description: "snapshot values: last wins", call: "simulate(1, [[2, 3, 4]])", expected: [1, 4] },
        { description: "batch that returns to the same value bails out", call: "simulate(3, [[(c) => c + 1, (c) => c - 1]])", expected: [3], hidden: true },
      ],
      solution: `function simulate(initial, events) {
  let state = typeof initial === "function" ? initial() : initial;
  const rendered = [state];
  for (const batch of events) {
    let next = state;
    for (const action of batch) {
      next = typeof action === "function" ? action(next) : action;
    }
    if (!Object.is(next, state)) {
      state = next;
      rendered.push(state);
    }
  }
  return rendered;
}`,
      explanation: "Each batch is one render's worth of queued updates, processed in order exactly as React does. Only the final value of a batch matters for rendering, which is why a +1/−1 pair results in no render at all. The lazy initialiser runs once, before the first render.",
    },
    {
      kind: "code",
      id: "hook-order-check",
      title: "Detect a Rules of Hooks violation",
      difficulty: "easy",
      language: "javascript",
      prompt: "Each render is recorded as the array of hook names called in order, e.g. `[\"useState\", \"useEffect\"]`. Write `firstHookMismatch(renders)` that returns the index of the first render whose hook list differs (in length or any position) from the **first** render, or `-1` if every render matches.",
      requirements: ["Compare each render against render 0", "Different length counts as a mismatch", "Return -1 when all match"],
      starter: `function firstHookMismatch(renders) {
  return -1;
}
`,
      hints: [
        "Loop from index 1 and compare with `renders[0]`.",
        "Two lists match if lengths are equal and `every((name, i) => name === base[i])`.",
      ],
      tests: [
        { description: "consistent order", call: "firstHookMismatch([[\"useState\", \"useEffect\"], [\"useState\", \"useEffect\"]])", expected: -1 },
        { description: "conditional hook skipped on render 2", call: "firstHookMismatch([[\"useState\", \"useState\"], [\"useState\", \"useState\"], [\"useState\"]])", expected: 2 },
        { description: "order swapped", call: "firstHookMismatch([[\"useState\", \"useRef\"], [\"useRef\", \"useState\"]])", expected: 1, hidden: true },
      ],
      solution: `function firstHookMismatch(renders) {
  const base = renders[0] ?? [];
  for (let i = 1; i < renders.length; i++) {
    const current = renders[i];
    const same = current.length === base.length && current.every((name, j) => name === base[j]);
    if (!same) return i;
  }
  return -1;
}`,
      explanation: "This is the check React performs implicitly: on every update render it expects to find the same hook at the same position. A missing or reordered hook means later state would be read from the wrong slot, so React throws an error in development.",
    },
    {
      kind: "self-check",
      id: "fix-usestate-bugs",
      title: "Fix three useState bugs",
      difficulty: "medium",
      language: "tsx",
      prompt: `Find and fix the bugs:

\`\`\`tsx
function Scoreboard({ players }) {
  if (players.length === 0) return <p>No players</p>;
  const [scores, setScores] = useState(computeInitialScores(players));

  function addPoints(id) {
    scores[id] += 1;
    setScores(scores);
  }
  function addBonus(id) {
    setScores({ ...scores, [id]: scores[id] + 5 });
    setScores({ ...scores, [id]: scores[id] + 5 });
  }
  /* … */
}
\`\`\``,
      requirements: ["Identify each bug", "Explain the mechanism", "Rewrite the code"],
      hints: ["Look at hook placement, the initialiser, mutation and queued updates.", "Every fix maps to one subtopic of this lesson."],
      checklist: [
        "`useState` moved above the early return",
        "Initialiser passed lazily: `useState(() => computeInitialScores(players))`",
        "`addPoints` creates a new object instead of mutating (`setScores((s) => ({ ...s, [id]: s[id] + 1 }))`)",
        "`addBonus` uses updater functions so both +5 updates apply (+10 total)",
      ],
      solution: `function Scoreboard({ players }) {
  const [scores, setScores] = useState(() => computeInitialScores(players));
  if (players.length === 0) return <p>No players</p>;

  function addPoints(id) {
    setScores((s) => ({ ...s, [id]: s[id] + 1 }));
  }
  function addBonus(id) {
    setScores((s) => ({ ...s, [id]: s[id] + 5 }));
    setScores((s) => ({ ...s, [id]: s[id] + 5 }));
  }
  /* … */
}`,
      explanation: "The hook must run on every render (Rules of Hooks); the initialiser should be lazy; mutation keeps the same reference so React bails out; and two snapshot-based updates collapse into one, while updater functions chain.",
    },
  ],

  quiz: [
    {
      id: "q-three-updates",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`count` is 0. After one click, what is rendered?",
      code: { language: "tsx", code: `<button onClick={() => {\n  setCount(count + 1);\n  setCount((c) => c + 1);\n  setCount(count + 1);\n}}>{count}</button>` },
      options: ["1", "2", "3", "0"],
      answer: 0,
      explanation: "Queue: value 1 → 1; updater → 2; value `count + 1` = 1 → 1. The last plain value replaces the accumulated state.",
    },
    {
      id: "q-lazy",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How often is `loadSettings` called with `useState(loadSettings())` versus `useState(loadSettings)`?",
      options: [
        "Once in both cases",
        "Every render vs only on mount",
        "Only on mount vs every render",
        "Never vs once",
      ],
      answer: 1,
      explanation: "The first form calls the function as an argument on every render; React ignores the result after mount. The second passes the function, which React calls only during the initial render.",
    },
    {
      id: "q-mutation",
      format: "boolean",
      category: "bug",
      difficulty: "easy",
      prompt: "`items.push(x); setItems(items);` reliably re-renders the list.",
      answer: false,
      explanation: "Same reference → `Object.is` returns true → React bails out. Use `setItems([...items, x])`.",
    },
    {
      id: "q-setter-stable",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The setter function returned by `useState` has the same identity on every render.",
      answer: true,
      explanation: "React guarantees `setState` identity is stable, which is why it can be omitted from effect dependency arrays.",
    },
    {
      id: "q-reset",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A `<EditProfile user={user} />` form keeps showing the previous user's edits after selecting a different user. What is the idiomatic fix?",
      options: [
        "Copy `user` into state in an effect whenever it changes",
        "Render `<EditProfile key={user.id} user={user} />`",
        "Call `setState` during render",
        "Wrap `EditProfile` in `memo`",
      ],
      answer: 1,
      explanation: "A new key makes React treat it as a new instance, discarding the old state and mounting fresh state for the new user.",
    },
    {
      id: "q-hook-list",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "React matches `useState` calls to stored state by their call ____ within the component's render. (One word.)",
      accepted: ["order", "position", "index"],
      explanation: "Hooks are stored in a linked list on the fiber and consumed in call order.",
    },
  ],

  recap: [
    "The argument to `useState` is only used on mount; pass a function to compute it lazily.",
    "Setters enqueue values or updater functions; values replace, updaters transform in order.",
    "React bails out when the new state is `Object.is`-equal to the current one; mutation therefore does nothing visible.",
    "The setter's identity is stable across renders.",
    "Hook state is stored on the fiber in call order, which is why hooks must not be conditional.",
    "State is tied to a tree position; changing `key` resets it.",
  ],

  flashcards: [
    { id: "fc-lazy", kind: "syntax", front: "Lazy initial state syntax?", back: "`useState(() => expensiveInit())` or `useState(expensiveInit)`: called only on mount." },
    { id: "fc-updater", kind: "concept", front: "When should you use an updater function?", back: "When the next state depends on the previous one, especially with multiple queued updates or possibly stale closures." },
    { id: "fc-bailout", kind: "definition", front: "State bail-out", back: "If the new state is `Object.is`-equal to the old one, React skips re-rendering the component's children and effects." },
    { id: "fc-rules", kind: "interview", front: "Why can't hooks be called conditionally?", back: "React identifies hooks by call order in a per-fiber linked list; skipping one shifts every later hook to the wrong state." },
    { id: "fc-fn-state", kind: "mistake", front: "How do you store a function as state?", back: "Wrap it: `useState(() => fn)` and `setState(() => nextFn)`, otherwise React calls it." },
  ],

  references: [
    { label: "react.dev: useState", url: "https://react.dev/reference/react/useState" },
    { label: "react.dev: Queueing a series of state updates", url: "https://react.dev/learn/queueing-a-series-of-state-updates" },
    { label: "react.dev: Rules of Hooks", url: "https://react.dev/reference/rules/rules-of-hooks" },
    { label: "react.dev: Preserving and resetting state", url: "https://react.dev/learn/preserving-and-resetting-state" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Immutable state updates                                          */
/* -------------------------------------------------------------------------- */

const immutableStateUpdates: Lesson = {
  slug: "immutable-state-updates",
  title: "Immutable State Updates: Objects, Nested Data and Arrays",
  level: "intermediate",
  minutes: 35,
  summary: "Update objects, nested structures and arrays in state without mutation, using spread, non-mutating array methods, structuredClone and Immer, and understand why React needs it.",
  objectives: [
    "Explain why React requires new references for changed state",
    "Update nested objects by copying only the path that changes",
    "Add, remove, replace, insert, toggle and sort array items immutably",
    "Choose between spread, structuredClone and Immer for a given update",
  ],
  keyConcepts: ["Immutability", "Reference equality", "Structural sharing", "Spread syntax", "Non-mutating array methods", "structuredClone", "Immer / use-immer", "Normalised state"],

  what: `**Immutable updates** mean you never change an object or array that is already in state. Instead you create a **new** object or array containing the changes and pass it to the setter.

\`\`\`tsx
setUser({ ...user, name: "Ada" });          // not user.name = "Ada"
setTodos([...todos, newTodo]);              // not todos.push(newTodo)
setTodos(todos.filter((t) => t.id !== id)); // not todos.splice(i, 1)
\`\`\`

Only the objects along the changed path are copied; everything else is **shared** with the previous state (structural sharing). Treat state as **read-only**, even though JavaScript lets you mutate it.`,

  why: `React's whole update model relies on cheap identity checks:

- \`useState\` bails out when \`Object.is(old, new)\` is true; a mutated object is the same reference, so **nothing re-renders**.
- \`memo\`, \`useMemo\`, \`useEffect\` dependency arrays and context propagation all compare **references**. Mutation makes them see "no change" when there was one, or forces you into deep comparisons that are slow.
- Previous renders' snapshots stay intact, enabling features like undo/redo, time-travel debugging, optimistic updates and concurrent rendering (where React may render with older state).
- Mutation bugs are action-at-a-distance: a child mutating a prop object silently changes its parent's state.`,

  how: `JavaScript objects are passed by reference. \`const next = state\` copies the reference, not the data. To produce a changed version you:

1. **Copy** the object at each level from the root down to the change (\`{ ...obj }\`, \`[...arr]\`).
2. **Replace** the field that changed in the copy.
3. **Reuse** every untouched branch as-is.

The result is a new root (so \`Object.is\` sees a change), new objects along the changed path (so memoised components reading those parts update), and identical references elsewhere (so components reading untouched branches can skip work).

For arrays, prefer methods that return a new array: \`map\`, \`filter\`, \`slice\`, \`concat\`, spread, and the ES2023 copying methods \`toSorted\`, \`toReversed\`, \`toSpliced\` and \`with\`. Avoid \`push\`, \`pop\`, \`shift\`, \`unshift\`, \`splice\`, \`sort\`, \`reverse\` and index assignment on state arrays.`,

  subtopics: [
    {
      title: "Updating objects",
      body: `Spread the old object and override the changed fields. For forms, a single handler can use a computed property name. Remember that spread is **shallow**: nested objects are still shared, so changing them requires copying them too.`,
      code: {
        language: "tsx",
        code: `const [form, setForm] = useState({ firstName: "", lastName: "", email: "" });

function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
  const { name, value } = e.target;
  setForm((f) => ({ ...f, [name]: value }));
}`,
      },
    },
    {
      title: "Updating nested objects",
      body: `Copy every level from the root to the change. Deeply nested state becomes verbose; that is a signal to **flatten (normalise)** it, for example storing entities by id in a dictionary and referencing them by id, or to use Immer.`,
      code: {
        language: "tsx",
        code: `setPerson((p) => ({
  ...p,
  artwork: {
    ...p.artwork,
    city: "Lisbon", // only artwork and the root are new objects
  },
}));`,
      },
    },
    {
      title: "Array operations cheat sheet",
      body: `| Goal | Avoid (mutates) | Prefer (returns new) |
|---|---|---|
| Add | \`push\`, \`unshift\` | \`[...arr, x]\`, \`[x, ...arr]\` |
| Remove | \`splice\`, \`pop\`, \`shift\` | \`filter\`, \`toSpliced(i, 1)\` |
| Replace / update | \`arr[i] = x\` | \`map\`, \`with(i, x)\` |
| Insert at index | \`splice(i, 0, x)\` | \`[...arr.slice(0, i), x, ...arr.slice(i)]\`, \`toSpliced(i, 0, x)\` |
| Sort / reverse | \`sort\`, \`reverse\` | \`toSorted\`, \`toReversed\`, or copy then sort |

When updating an item, copy **the item** too: \`todos.map(t => t.id === id ? { ...t, done: !t.done } : t)\`. Copying the array alone (\`[...todos]\`) and then mutating \`copy[i].done\` still mutates the shared item object.`,
    },
    {
      title: "structuredClone: when a deep copy is right (and wrong)",
      body: `\`structuredClone(value)\` makes a deep copy of plain data (objects, arrays, Maps, Sets, Dates). It is convenient for one-off transformations, building a draft in a reducer, or copying data received from outside.

As a default update strategy it has costs: it copies **everything**, so every nested reference changes, defeating memoisation of untouched branches; it is slower for large state; and it throws on functions and DOM nodes. Prefer path copying, and use \`structuredClone\` deliberately.`,
    },
    {
      title: "Immer and use-immer",
      body: `[Immer](https://immerjs.github.io/immer/) lets you write "mutating" code against a **draft** proxy; it records the changes and produces a new immutable object with structural sharing. The \`use-immer\` package provides \`useImmer\` and \`useImmerReducer\`. Redux Toolkit uses Immer internally (part B).

Immer is ideal for deeply nested updates. It adds a small dependency and a proxy cost, and the "mutation" is safe only inside the producer callback.`,
      code: {
        language: "tsx",
        code: `import { useImmer } from "use-immer";

const [board, updateBoard] = useImmer(initialBoard);

function moveCard(cardId: string, toColumn: string) {
  updateBoard((draft) => {
    const card = draft.cards[cardId];
    draft.columns[card.column].cardIds = draft.columns[card.column].cardIds.filter((id) => id !== cardId);
    draft.columns[toColumn].cardIds.push(cardId); // safe: draft is a proxy
    card.column = toColumn;
  });
}`,
      },
    },
  ],

  syntax: {
    body: "The everyday immutable update patterns in one place:",
    code: {
      language: "tsx",
      code: `// Object
setUser((u) => ({ ...u, name }));
// Nested object
setUser((u) => ({ ...u, address: { ...u.address, city } }));
// Array: add, remove, update, insert, sort
setTodos((ts) => [...ts, todo]);
setTodos((ts) => ts.filter((t) => t.id !== id));
setTodos((ts) => ts.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
setTodos((ts) => ts.toSpliced(index, 0, todo));
setTodos((ts) => ts.toSorted((a, b) => a.title.localeCompare(b.title)));
// Map / Set: copy, then change the copy
setSelected((s) => { const next = new Set(s); next.add(id); return next; });`,
    },
  },

  examples: [
    {
      id: "structural-sharing",
      title: "Structural sharing: only the changed path is new",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const state = {
  user: { name: "Ada", address: { city: "London", zip: "N1" } },
  settings: { theme: "dark" },
};

const next = {
  ...state,
  user: {
    ...state.user,
    address: { ...state.user.address, city: "Paris" },
  },
};

console.log("root changed:", next !== state);
console.log("user changed:", next.user !== state.user);
console.log("address changed:", next.user.address !== state.user.address);
console.log("settings shared:", next.settings === state.settings);
console.log("old state intact:", state.user.address.city);`,
      expectedOutput: `root changed: true
user changed: true
address changed: true
settings shared: true
old state intact: London`,
      explanation: "Every object on the path root → user → address is new, so reference checks along that path detect the change. `settings` is the same object, so a memoised component that reads only `settings` can skip re-rendering. The previous snapshot is untouched, which is what makes undo and concurrent rendering safe.",
    },
    {
      id: "array-helpers",
      title: "Array updates without mutation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const todos = [
  { id: 1, title: "Write tests", done: false },
  { id: 2, title: "Deploy", done: false },
  { id: 3, title: "Celebrate", done: true },
];

const added = [...todos, { id: 4, title: "Retro", done: false }];
const removed = todos.filter((t) => t.id !== 2);
const toggled = todos.map((t) => (t.id === 1 ? { ...t, done: !t.done } : t));
const inserted = todos.toSpliced(1, 0, { id: 5, title: "Review", done: false });
const sorted = todos.toSorted((a, b) => a.title.localeCompare(b.title));

const titles = (list) => list.map((t) => t.id).join(",");
console.log("added   ", titles(added));
console.log("removed ", titles(removed));
console.log("toggled ", toggled[0].done, "original", todos[0].done);
console.log("inserted", titles(inserted));
console.log("sorted  ", titles(sorted));
console.log("original", titles(todos));
console.log("untouched items shared:", toggled[1] === todos[1]);`,
      expectedOutput: `added    1,2,3,4
removed  1,3
toggled  true original false
inserted 1,5,2,3
sorted   3,2,1
original 1,2,3
untouched items shared: true`,
      explanation: "Each operation returns a new array and leaves `todos` intact. `map` with a spread copies only the toggled item; the other item objects are shared. `toSpliced` and `toSorted` (ES2023, available in all current browsers and Node 20+) are the copying versions of `splice` and `sort`.",
    },
    {
      id: "shallow-copy-trap",
      title: "The shallow-copy trap",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const prev = [{ id: 1, done: false }];

// Looks immutable: copies the array...
const copy = [...prev];
copy[0].done = true;            // ...but mutates the shared item object!

console.log("array is new:", copy !== prev);
console.log("prev item mutated:", prev[0].done);

// structuredClone copies deeply, but every reference changes
const state = { a: { n: 1 }, b: { n: 2 } };
const cloned = structuredClone(state);
cloned.a.n = 10;
console.log("b still shared after clone:", cloned.b === state.b);
console.log("original a:", state.a.n);`,
      expectedOutput: `array is new: true
prev item mutated: true
b still shared after clone: false
original a: 1`,
      explanation: "Spread copies one level. Mutating an element of the copied array changes the element in the previous state too, corrupting the old snapshot. `structuredClone` avoids that, but also replaces `b` even though it did not change, so any memoised consumer of `b` re-renders. Path copying gets both properties right.",
    },
    {
      id: "normalised-state",
      title: "Real-world: normalised state for a kanban board",
      level: "real-world",
      language: "tsx",
      code: `type Card = { id: string; title: string; columnId: string };
type Board = {
  cards: Record<string, Card>;               // entities by id
  columns: Record<string, { id: string; cardIds: string[] }>;
};

export function moveCard(board: Board, cardId: string, toColumnId: string): Board {
  const card = board.cards[cardId];
  const from = board.columns[card.columnId];
  const to = board.columns[toColumnId];
  if (from.id === to.id) return board;        // no change: same reference → bail-out

  return {
    cards: { ...board.cards, [cardId]: { ...card, columnId: toColumnId } },
    columns: {
      ...board.columns,
      [from.id]: { ...from, cardIds: from.cardIds.filter((id) => id !== cardId) },
      [to.id]: { ...to, cardIds: [...to.cardIds, cardId] },
    },
  };
}

// In a component:
// setBoard((b) => moveCard(b, cardId, columnId));`,
      explanation: "Storing cards by id and columns as lists of ids keeps every update at most two levels deep. The function returns the same `board` when nothing changes, so React bails out. Untouched columns and cards keep their identity, so memoised `<Column>` and `<Card>` components for them skip re-rendering. Being a pure function, `moveCard` is trivial to unit test and to reuse as a reducer case.",
    },
    {
      id: "immer-reducer",
      title: "Same update with Immer",
      level: "intermediate",
      language: "tsx",
      code: `import { produce } from "immer";

const next = produce(board, (draft) => {
  const card = draft.cards[cardId];
  const from = draft.columns[card.columnId];
  from.cardIds = from.cardIds.filter((id) => id !== cardId);
  draft.columns[toColumnId].cardIds.push(cardId);
  card.columnId = toColumnId;
});
// next is a new, frozen (in development) object; board is unchanged.`,
      explanation: "Immer records the writes made to the draft and builds a new object with structural sharing, exactly like the hand-written version. It is easier to read for deep updates; the trade-off is a dependency and the rule that drafts must not escape the producer.",
    },
  ],

  internals: `### Why references, not deep equality?

Comparing two references is O(1). Comparing two trees deeply is O(size of the data) and would have to run for every \`setState\`, every memoised component and every dependency array, on every render. React chose a contract instead: **if data changed, its reference changed**. Immutable updates are how you keep your side of that contract.

### What React does with your new state

When you call \`setTodos(newArray)\`, React stores \`newArray\` in the hook's queue. During the next render the component receives it, creates new elements, and reconciliation compares element props. For each child wrapped in \`memo\`, React shallow-compares props with \`Object.is\` per key: children receiving shared, untouched objects are skipped; children receiving new objects re-render. That is structural sharing paying off.

### Frozen state in development

React does not freeze your state, but Immer freezes produced objects in development builds, and React's Strict Mode double-invokes updaters and reducers so that accidental mutation of the previous state becomes visible (the second call sees already-mutated data and yields a different result).

### Concurrent rendering

With concurrent features (transitions, Suspense), React may render a component with a state snapshot, pause, and later render with another. If code mutated shared objects in between, an earlier render could display data from a later one ("tearing"). Immutable snapshots make each render self-consistent.`,

  mistakes: [
    {
      title: "Mutating then setting the same reference",
      explanation: "The state object changes but its reference does not, so React bails out and the UI shows stale data until something else re-renders.",
      wrong: { language: "tsx", code: `function addTag(tag: string) {\n  post.tags.push(tag);\n  setPost(post);\n}` },
      right: { language: "tsx", code: `function addTag(tag: string) {\n  setPost((p) => ({ ...p, tags: [...p.tags, tag] }));\n}` },
    },
    {
      title: "Sorting the state array in place",
      explanation: "`sort()` and `reverse()` mutate the array in place, including when called during render to display a sorted view. Copy first, or use `toSorted`.",
      wrong: { language: "tsx", code: `const visible = products.sort((a, b) => a.price - b.price); // mutates state` },
      right: { language: "tsx", code: `const visible = products.toSorted((a, b) => a.price - b.price);` },
    },
    {
      title: "Copying the array but mutating an item",
      explanation: "A shallow array copy still shares its item objects. Copy the item you change as well.",
      wrong: { language: "tsx", code: `const next = [...todos];\nnext[i].done = true;\nsetTodos(next);` },
      right: { language: "tsx", code: `setTodos(todos.map((t, j) => (j === i ? { ...t, done: true } : t)));` },
    },
    {
      title: "Forgetting a level in nested spreads",
      explanation: "`{ ...state, address: { city } }` replaces the whole `address` object, dropping `zip` and `street`. Spread every level you rebuild.",
      wrong: { language: "tsx", code: `setUser((u) => ({ ...u, address: { city: "Paris" } }));` },
      right: { language: "tsx", code: `setUser((u) => ({ ...u, address: { ...u.address, city: "Paris" } }));` },
    },
  ],

  bestPractices: [
    "Treat every value in state (and every prop) as read-only.",
    "Copy only along the path that changes; reuse untouched branches to preserve memoisation.",
    "Use `map`/`filter`/spread and the ES2023 copying methods (`toSorted`, `toSpliced`, `with`).",
    "Return the previous state unchanged when an update is a no-op, so React can bail out.",
    "Normalise deeply nested data (entities by id) to keep updates shallow.",
    "Reach for Immer (`use-immer`, Redux Toolkit) when nested updates become hard to read.",
  ],

  interview: [
    {
      question: "Why must React state be updated immutably?",
      answer: "React detects changes by reference (`Object.is`) in `setState` bail-outs, `memo`, hook dependency arrays and context. A mutated object keeps its reference, so React thinks nothing changed and skips work, leaving the UI stale. Immutability also keeps old snapshots intact for concurrent rendering, undo and debugging.",
      level: "beginner",
    },
    {
      question: "What is structural sharing?",
      answer: "When producing a new version of nested data, you copy only the objects on the path to the change and reuse references to every unchanged subtree. The new root differs, so changes are detectable, and untouched branches keep their identity, so consumers of those branches can skip work. Immer and persistent data structures rely on it.",
      level: "intermediate",
    },
    {
      question: "Would you use `structuredClone` or `JSON.parse(JSON.stringify())` to update state?",
      answer: "Not as a default. Both copy everything, so every reference changes and memoisation of untouched parts is lost, and they are slower on large state. JSON round-tripping also loses Dates, Maps, Sets, undefined and functions. They can be fine for one-off copies of external data; for updates, copy the changed path or use Immer.",
      level: "intermediate",
    },
    {
      question: "How does Immer produce immutable updates from mutating code?",
      answer: "It gives you a Proxy-based draft of the base state. Reads go through to the original; writes create copies of the touched nodes lazily (copy-on-write) and are recorded. When the producer finishes, Immer assembles a new tree containing the copied nodes and the original references for everything untouched, optionally freezing it.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "set-in",
      title: "Immutable setIn",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `setIn(obj, path, value)` that returns a **new** object with the property at `path` (an array of keys) set to `value`, copying only the objects along the path and sharing every other branch. Do not mutate `obj`. If an intermediate key is missing, create an empty object for it.",
      requirements: ["Never mutate the input", "Copy only objects on the path", "Create missing intermediate objects"],
      input: "setIn({ a: { b: 1 }, c: { d: 2 } }, [\"a\", \"b\"], 5)",
      expectedOutput: "{ a: { b: 5 }, c: { d: 2 } } (and result.c === input.c)",
      starter: `function setIn(obj, path, value) {
  let node = obj;
  for (let i = 0; i < path.length - 1; i++) node = node[path[i]];
  node[path[path.length - 1]] = value; // mutates!
  return obj;
}
`,
      hints: [
        "Recursion is natural: `setIn(obj, [key, ...rest], value)`.",
        "Base case: when `path.length === 1`, return `{ ...obj, [key]: value }`.",
        "Otherwise return `{ ...obj, [key]: setIn(obj?.[key] ?? {}, rest, value) }`.",
      ],
      tests: [
        { description: "sets a nested value", call: "setIn({ a: { b: 1 }, c: { d: 2 } }, [\"a\", \"b\"], 5)", expected: { a: { b: 5 }, c: { d: 2 } } },
        {
          description: "does not mutate and shares untouched branches",
          call: "(() => { const s = { a: { b: 1 }, c: { d: 2 } }; const n = setIn(s, [\"a\", \"b\"], 5); return [s.a.b, n !== s, n.a !== s.a, n.c === s.c]; })()",
          expected: [1, true, true, true],
        },
        { description: "creates missing objects", call: "setIn({}, [\"x\", \"y\", \"z\"], true)", expected: { x: { y: { z: true } } } },
        { description: "top-level key", call: "setIn({ a: 1, b: 2 }, [\"b\"], 3)", expected: { a: 1, b: 3 }, hidden: true },
      ],
      solution: `function setIn(obj, path, value) {
  const [key, ...rest] = path;
  const base = obj ?? {};
  if (rest.length === 0) {
    return { ...base, [key]: value };
  }
  return { ...base, [key]: setIn(base[key], rest, value) };
}`,
      explanation: "Each recursion level spreads the current object (a shallow copy) and replaces one key with the result of the deeper call. Only objects on the path are new; siblings like `c` are copied by reference. This is exactly what hand-written nested spreads do, generalised.",
    },
    {
      kind: "code",
      id: "todo-ops",
      title: "Immutable list operations",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement three pure helpers for a task list (`{ id, title, done }[]`): `addTodo(list, item)` appends `item`; `toggleTodo(list, id)` flips `done` for the matching id (copying only that item); `moveTodo(list, from, to)` moves the item at index `from` to index `to`. None may mutate `list`.",
      requirements: ["Return new arrays", "Copy only the changed item when toggling", "Original list unchanged"],
      starter: `function addTodo(list, item) {
  list.push(item);
  return list;
}
function toggleTodo(list, id) {
  const item = list.find((t) => t.id === id);
  item.done = !item.done;
  return list;
}
function moveTodo(list, from, to) {
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  return list;
}
`,
      hints: [
        "`addTodo`: `[...list, item]`. `toggleTodo`: `map` with a spread for the match.",
        "`moveTodo`: copy with `[...list]` (or use `toSpliced`) before splicing, so the original is untouched.",
      ],
      tests: [
        {
          description: "add does not mutate",
          call: "(() => { const l = [{ id: 1, title: 'a', done: false }]; const n = addTodo(l, { id: 2, title: 'b', done: false }); return [l.length, n.length]; })()",
          expected: [1, 2],
        },
        {
          description: "toggle copies only the changed item",
          call: "(() => { const l = [{ id: 1, title: 'a', done: false }, { id: 2, title: 'b', done: false }]; const n = toggleTodo(l, 1); return [n[0].done, l[0].done, n[1] === l[1], n !== l]; })()",
          expected: [true, false, true, true],
        },
        {
          description: "move item 0 to index 2",
          call: "(() => { const l = [{ id: 1 }, { id: 2 }, { id: 3 }]; const n = moveTodo(l, 0, 2); return [n.map((t) => t.id), l.map((t) => t.id)]; })()",
          expected: [[2, 3, 1], [1, 2, 3]],
        },
      ],
      solution: `function addTodo(list, item) {
  return [...list, item];
}
function toggleTodo(list, id) {
  return list.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
}
function moveTodo(list, from, to) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}`,
      explanation: "Mutating methods are fine on a *fresh copy* you own, which is how `moveTodo` uses `splice`. `toggleTodo` creates one new item and shares the rest, so memoised rows for other todos can skip rendering.",
    },
    {
      kind: "self-check",
      id: "flatten-state",
      title: "Normalise a nested state shape",
      difficulty: "hard",
      language: "typescript",
      prompt: `This state makes "rename a comment" a five-level spread. Redesign it into a normalised shape and write the rename update.

\`\`\`ts
type State = {
  projects: { id: string; name: string; tasks: { id: string; title: string; comments: { id: string; text: string }[] }[] }[];
};
\`\`\``,
      requirements: ["Entities stored by id", "Relationships stored as id arrays", "A `renameComment(state, commentId, text)` pure function"],
      hints: ["Make `projects`, `tasks` and `comments` separate `Record<string, …>` tables.", "Parents keep `taskIds` / `commentIds` arrays."],
      checklist: [
        "Three tables keyed by id: projects, tasks, comments",
        "Parents reference children through id arrays",
        "`renameComment` copies only the root, the `comments` table and one comment",
        "No array searches are needed to find the comment",
      ],
      solution: `type State = {
  projects: Record<string, { id: string; name: string; taskIds: string[] }>;
  tasks: Record<string, { id: string; title: string; commentIds: string[] }>;
  comments: Record<string, { id: string; text: string }>;
};

function renameComment(state: State, commentId: string, text: string): State {
  return {
    ...state,
    comments: {
      ...state.comments,
      [commentId]: { ...state.comments[commentId], text },
    },
  };
}`,
      explanation: "Normalisation turns a deep, search-heavy update into a two-level spread with O(1) lookup. Projects and tasks keep their references, so their components skip re-rendering when only a comment changes. This is the shape Redux Toolkit's `createEntityAdapter` produces.",
    },
  ],

  quiz: [
    {
      id: "q-spread-shallow",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const a = { x: { y: 1 } };\nconst b = { ...a };\nb.x.y = 2;\nconsole.log(a.x.y, a === b, a.x === b.x);` },
      options: ["1 false false", "2 false true", "2 true true", "1 false true"],
      answer: 1,
      explanation: "Spread is shallow: `b` is a new object, but `b.x` is the same object as `a.x`, so the mutation is visible through `a`.",
    },
    {
      id: "q-mutating-methods",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which array methods **mutate** the array they are called on? (Select all that apply)",
      options: ["push", "map", "sort", "toSorted", "splice", "filter"],
      answers: [0, 2, 4],
      explanation: "`push`, `sort` and `splice` mutate. `map`, `filter` and `toSorted` return new arrays.",
    },
    {
      id: "q-noop-return",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Returning the same state object from an updater when nothing changed lets React skip re-rendering.",
      answer: true,
      explanation: "`Object.is(prev, prev)` is true, so React bails out. That is why helper functions should return the original reference for no-ops.",
    },
    {
      id: "q-sort-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A component renders `const sorted = items.sort(byName)` where `items` is a prop from parent state. What is the problem?",
      options: [
        "Nothing: sorting during render is fine",
        "It mutates the parent's state array in place during render",
        "`sort` returns undefined",
        "It causes an infinite render loop",
      ],
      answer: 1,
      explanation: "`sort` reorders in place, mutating state owned by another component during render, which breaks purity. Use `items.toSorted(byName)` or `[...items].sort(byName)`.",
    },
    {
      id: "q-clone-cost",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A team updates state with `setState(structuredClone(next))` everywhere. Memoised list rows now re-render on every change. Why?",
      options: [
        "`structuredClone` is asynchronous",
        "Deep cloning gives every nested object a new reference, so memo's shallow prop comparison sees all rows as changed",
        "`memo` does not work with cloned objects",
        "`structuredClone` freezes objects",
      ],
      answer: 1,
      explanation: "Structural sharing is lost: untouched rows receive brand-new objects, so shallow comparisons fail.",
    },
    {
      id: "q-toggle-fill",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete: `setTodos(todos.____((t) => t.id === id ? { ...t, done: !t.done } : t))`",
      accepted: ["map"],
      explanation: "`map` returns a new array with one replaced item and shared references for the rest.",
    },
  ],

  recap: [
    "Never mutate state; create new objects and arrays and pass them to the setter.",
    "React detects changes by reference, so mutation leads to skipped renders and stale UI.",
    "Copy only the path that changes (structural sharing) to keep memoisation effective.",
    "Use `map`, `filter`, spread, `toSorted`, `toSpliced` and `with` for arrays.",
    "Spread is shallow; copy nested objects you change and the items you modify.",
    "Normalise deep data or use Immer when nested updates become unwieldy.",
  ],

  flashcards: [
    { id: "fc-structural", kind: "definition", front: "Structural sharing", back: "Copy only objects on the path to a change; reuse references for everything else." },
    { id: "fc-array-cheats", kind: "syntax", front: "Immutable remove / update / insert?", back: "`filter`, `map` with spread for the item, `toSpliced(i, 0, x)` or slice + spread." },
    { id: "fc-mutation", kind: "mistake", front: "`state.items.push(x); setState(state)` — what happens?", back: "Same reference → bail-out → no re-render; the old snapshot is corrupted too." },
    { id: "fc-immer", kind: "concept", front: "How does Immer work?", back: "You mutate a Proxy draft; Immer copies touched nodes (copy-on-write) and returns a new tree with structural sharing." },
    { id: "fc-clone", kind: "interview", front: "Why not deep-clone state on every update?", back: "It changes every reference (breaking memoisation), costs O(n), and fails on functions; path copying is cheaper and precise." },
  ],

  references: [
    { label: "react.dev: Updating objects in state", url: "https://react.dev/learn/updating-objects-in-state" },
    { label: "react.dev: Updating arrays in state", url: "https://react.dev/learn/updating-arrays-in-state" },
    { label: "MDN: Array.prototype.toSorted", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
    { label: "MDN: structuredClone", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone" },
    { label: "Immer documentation", url: "https://immerjs.github.io/immer/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const stateHooks: Module = {
  slug: "state-hooks",
  title: "State Hooks in Depth: useState and useReducer",
  level: "intermediate",
  introduction: `You already know that state is a per-render snapshot and that setters trigger re-renders. This module opens the box: how React stores hook state on the fiber in call order, how queued updates are processed, when React bails out, why every update must produce new objects, and how \`useReducer\` centralises complex update logic into a pure, testable function.`,
  objectives: [
    "Predict the result of queued state updates and identify bail-outs",
    "Explain the Rules of Hooks in terms of how React stores hook state",
    "Update objects, nested data and arrays immutably with structural sharing",
    "Model complex state transitions with reducers and typed actions",
  ],
  lessons: [useStateInDepth, immutableStateUpdates, useReducerLesson],
  quiz: [
    {
      id: "m7-queue",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`n` is 10. What does the next render show after this handler runs?",
      code: { language: "tsx", code: `setN((x) => x * 2);\nsetN(n + 1);\nsetN((x) => x + 1);` },
      options: ["12", "22", "21", "11"],
      answer: 0,
      explanation: "10 → ×2 = 20 → replaced by `n + 1` = 11 → +1 = 12.",
    },
    {
      id: "m7-rules",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why does React forbid calling `useState` inside an `if`?",
      options: [
        "It would make the component impure",
        "Hooks are matched to stored state by call order; skipping one shifts all later hooks",
        "Conditional hooks run twice",
        "TypeScript cannot type them",
      ],
      answer: 1,
      explanation: "React keeps a per-fiber list of hooks consumed in order; a missing call desynchronises the list.",
    },
    {
      id: "m7-immutable",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Clicking “Add” does nothing visible. Why?",
      code: { language: "tsx", code: `function add() {\n  cart.items.push(product);\n  setCart(cart);\n}` },
      options: ["`push` is asynchronous", "Same reference: React bails out", "`setCart` needs `await`", "The cart must be stored in a ref"],
      answer: 1,
      explanation: "Create a new object: `setCart((c) => ({ ...c, items: [...c.items, product] }))`.",
    },
    {
      id: "m7-reducer-pure",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A reducer may call `fetch` and `localStorage.setItem` as long as it returns the new state.",
      answer: false,
      explanation: "Reducers must be pure: same input, same output, no side effects. React may call them more than once (Strict Mode does). Do side effects in event handlers or effects.",
    },
    {
      id: "m7-dispatch",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `useReducer` are true? (Select all that apply)",
      options: [
        "`dispatch` has a stable identity across renders",
        "The reducer receives the latest state, avoiding stale closures in handlers",
        "The third argument is a lazy initialiser function",
        "`dispatch` returns the new state synchronously",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "`dispatch` returns nothing; the new state is available on the next render."],
      explanation: "`dispatch` is stable, the reducer is applied to the queued state, and `useReducer(reducer, arg, init)` calls `init(arg)` once.",
    },
    {
      id: "m7-choose",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A checkout form has 12 fields, step navigation, validation errors and a \"reset\" button, and updates come from many handlers. Which approach fits best?",
      options: ["Twelve independent `useState` calls updated ad hoc", "`useReducer` with typed actions", "A global variable", "`useRef` for all fields"],
      answer: 1,
      explanation: "Related state changed by many events in many ways is the textbook case for a reducer: transitions are centralised, named and testable.",
    },
  ],
  assignment: {
    title: "Build a shopping cart with a tested reducer",
    brief: "Implement a cart page whose state (items, quantities, coupon, derived totals) is managed by `useReducer`, with all updates immutable and the reducer covered by unit tests.",
    requirements: [
      "A typed `CartAction` discriminated union with at least: `added`, `removed`, `quantityChanged`, `couponApplied`, `cleared`",
      "A pure `cartReducer` that never mutates its input and returns the same state for no-op actions",
      "The initial cart is loaded from storage with a lazy initialiser (`useReducer(reducer, key, init)`)",
      "Totals and item counts are derived during render, not stored",
      "Unit tests for every action, including an immutability check (previous state unchanged)",
    ],
    acceptanceCriteria: [
      "Adding the same product twice increments its quantity instead of duplicating it",
      "Changing a quantity to 0 removes the item",
      "An unknown action type throws an error in the reducer",
      "Memoised cart rows for unchanged items do not re-render when another item's quantity changes (check with the React DevTools Profiler)",
    ],
    stretchGoals: [
      "Implement undo/redo by keeping past and future states in the reducer",
      "Rewrite the reducer with `useImmerReducer` and compare readability",
    ],
  },
  summary: [
    "Hook state is stored on the fiber in call order; the Rules of Hooks protect that order.",
    "Setters enqueue values or updater functions; React processes the queue on the next render and bails out on `Object.is` equality.",
    "Immutable updates with structural sharing are what make reference-based change detection work.",
    "`useReducer` moves update logic into a pure, testable function driven by descriptive actions.",
    "`dispatch` and `setState` have stable identities, so they are safe to pass down and omit from dependencies.",
  ],
};

export default stateHooks;
