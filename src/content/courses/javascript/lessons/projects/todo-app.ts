import type { Lesson } from "@/types/content";

const todoApp: Lesson = {
  slug: "project-todo-app",
  title: "Project: To-do Application with a Pure Reducer and Persistence",
  level: "intermediate",
  minutes: 60,
  summary: "Build a to-do app whose entire behaviour lives in a pure reducer: add, toggle, edit, remove, clear completed, filter, persist and migrate saved data.",
  objectives: [
    "Model application state as plain data and change it only through actions",
    "Write a pure, immutable reducer and verify it never mutates its input",
    "Derive filtered lists and counters instead of storing them",
    "Persist state to localStorage with a versioned format and migrate old data safely",
    "Render state to the DOM with event delegation",
  ],
  keyConcepts: ["Single source of truth", "Actions", "Pure reducer", "Immutable updates", "Derived state", "Selectors", "Serialisation", "Schema versioning"],

  what: `A to-do app is the classic "first real app" because it has everything a product has, just small: a list of records, create/update/delete operations, filters, a counter and persistence.

Requirements for this build:

- **Add** a to-do (title is trimmed; empty titles are ignored).
- **Toggle** a to-do between active and completed.
- **Edit** a title; saving an empty title deletes the to-do (the behaviour of the well-known TodoMVC spec).
- **Remove** a to-do and **clear completed** todos in one click.
- **Filter** by All / Active / Completed and show "*n* items left".
- **Persist** across reloads, and survive data saved by an older version of the app.

The architectural goal is that all of this behaviour is implemented, and tested, **without a browser**.`,

  why: `Most UI bugs are state bugs: a counter that disagrees with the list, an item edited in one place but not another, a filter that "forgets" items. They happen when state is scattered across DOM nodes and mutated from many event handlers.

The reducer pattern (popularised by Redux and built into React as \`useReducer\`) fixes this by funnelling **every change through one pure function**: \`(state, action) → newState\`. Benefits you will see in this project:

- One place to read to understand every possible change.
- Trivial unit tests: call the function, compare the result.
- Undo/redo and time-travel debugging for free, because old states are never mutated.
- The same reducer works with vanilla DOM, React or a server.`,

  how: `The app is split into a pure core and a thin shell:

\`\`\`text
  click / keydown ──► dispatch(action) ──► todoReducer(state, action) ──► newState
                                                                         │
                         render(newState) ◄──────────── save(newState) ◄─┘
\`\`\`

- **State** is plain data: \`{ todos: [{ id, title, completed }], nextId }\`. The filter lives in the URL hash (\`#/active\`), not in the to-do list.
- **Actions** are objects describing *what happened*: \`{ type: "add", title }\`, \`{ type: "toggle", id }\`.
- **The reducer** returns a *new* state object for changes and the *same* object when nothing changed, which lets the shell skip work.
- **Selectors** derive values (\`visibleTodos\`, \`remaining\`) from state on demand.
- **The shell** owns side effects: reading the DOM, saving to \`localStorage\`, rendering.`,

  subtopics: [
    {
      title: "Step 1: Designing the state shape",
      body: `Store the **minimum** data and derive the rest. A \`remainingCount\` field would have to be updated on every add, toggle and remove; forget one place and the UI lies. Computing it with \`todos.filter((t) => !t.completed).length\` cannot drift.

Use stable numeric ids from a \`nextId\` counter kept in state rather than array indexes (which change on deletion) or \`Date.now()\` (which can collide when two todos are added in the same millisecond and makes tests non-deterministic). In a multi-device app you would switch to \`crypto.randomUUID()\`.`,
    },
    {
      title: "Step 2: Writing the reducer",
      body: `A \`switch\` on \`action.type\` with one case per action. Every case returns a new object built with spread and array methods that **copy**: \`map\`, \`filter\`, \`[...todos, item]\`. Never call \`push\`, \`splice\` or assign to \`item.completed\` on existing objects.

Return the original \`state\` for no-op actions (unknown types, adding an empty title). This preserves reference equality, so a renderer can check \`if (next === prev) return;\`.`,
      code: {
        language: "javascript",
        code: `case "toggle":
  return {
    ...state,
    todos: state.todos.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t)),
  };`,
      },
    },
    {
      title: "Step 3: Filters and derived state",
      body: `The filter is **view state**, not data: it belongs in the URL hash so that it survives reloads, can be bookmarked and works with the back button. A selector applies it:

\`\`\`js
const FILTERS = { all: () => true, active: (t) => !t.completed, completed: (t) => t.completed };
const visibleTodos = (todos, filter) => todos.filter(FILTERS[filter] ?? FILTERS.all);
\`\`\`

Pluralise the counter correctly ("1 item left", "2 items left"); for real localisation use \`Intl.PluralRules\`.`,
    },
    {
      title: "Step 4: Persistence and schema versions",
      body: `Save with \`localStorage.setItem("todos", JSON.stringify({ version: 2, todos }))\`. Load defensively, because stored data is **untrusted input**: it may be missing, corrupted, edited by the user in DevTools, or written by an older release with a different shape.

Write a \`loadTodos(raw)\` function that parses inside \`try/catch\`, checks \`version\`, migrates older formats, drops malformed records and falls back to an empty state. Keep it pure (it receives the raw string) so it can be tested without a browser.`,
    },
    {
      title: "Step 5: Rendering with event delegation",
      body: `Re-render the list from state after each dispatch. Put \`data-id\` on each \`<li>\` and attach **one** listener to the \`<ul>\`; use \`event.target.closest("li")\` to find which to-do was clicked. Newly rendered items then work without attaching new listeners, and nothing leaks when items are removed. Build items with \`textContent\` (never \`innerHTML\` with user titles) to avoid XSS.`,
    },
  ],

  syntax: {
    body: "Actions understood by the reducer:",
    code: {
      language: "javascript",
      code: `{ type: "add", title: "Buy milk" }
{ type: "toggle", id: 3 }
{ type: "edit", id: 3, title: "Buy oat milk" }   // empty title removes the to-do
{ type: "remove", id: 3 }
{ type: "clearCompleted" }
{ type: "toggleAll" }                             // all completed ⇢ all active, otherwise all completed`,
    },
  },

  examples: [
    {
      id: "todo-reducer-basic",
      title: "The reducer in action",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function todoReducer(state, action) {
  switch (action.type) {
    case "add": {
      const title = action.title.trim();
      if (!title) return state;
      return { todos: [...state.todos, { id: state.nextId, title, completed: false }], nextId: state.nextId + 1 };
    }
    case "toggle":
      return { ...state, todos: state.todos.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t)) };
    case "remove":
      return { ...state, todos: state.todos.filter((t) => t.id !== action.id) };
    default:
      return state;
  }
}

const actions = [
  { type: "add", title: "  Buy milk " },
  { type: "add", title: "Write report" },
  { type: "add", title: "   " },
  { type: "toggle", id: 1 },
  { type: "remove", id: 2 },
];
const finalState = actions.reduce(todoReducer, { todos: [], nextId: 1 });

for (const t of finalState.todos) console.log(t.id, t.title, t.completed);
console.log("nextId:", finalState.nextId);`,
      expectedOutput: `1 Buy milk true
nextId: 3`,
      explanation: "Because the reducer has the same signature as an `Array.prototype.reduce` callback, a list of actions can be replayed with `actions.reduce(todoReducer, initialState)`. That is exactly how you test it, and how time-travel debuggers rebuild any past state. The whitespace-only title is a no-op, so `nextId` only advanced twice.",
    },
    {
      id: "todo-derived",
      title: "Selectors: filters and a correctly pluralised counter",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const FILTERS = {
  all: () => true,
  active: (t) => !t.completed,
  completed: (t) => t.completed,
};

const visibleTodos = (todos, filter) => todos.filter(FILTERS[filter] ?? FILTERS.all);

const plural = new Intl.PluralRules("en-US");
function remainingLabel(todos) {
  const n = todos.filter(FILTERS.active).length;
  return n + (plural.select(n) === "one" ? " item left" : " items left");
}

const todos = [
  { id: 1, title: "Buy milk", completed: true },
  { id: 2, title: "Write report", completed: false },
  { id: 3, title: "Call Ada", completed: false },
];

console.log(visibleTodos(todos, "active").map((t) => t.title));
console.log(visibleTodos(todos, "completed").map((t) => t.title));
console.log(visibleTodos(todos, "bogus").length);
console.log(remainingLabel(todos));
console.log(remainingLabel(todos.slice(0, 2)));`,
      expectedOutput: `[ 'Write report', 'Call Ada' ]
[ 'Buy milk' ]
3
2 items left
1 item left`,
      explanation: "Nothing here is stored; everything is computed from `todos`. An unknown filter (for example from a hand-edited URL hash) falls back to `all` instead of crashing. `Intl.PluralRules` returns the plural category for a number, which is the correct basis for localised counters.",
    },
    {
      id: "todo-undo",
      title: "Immutability pays off: undo/redo in 20 lines",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const todoReducer = (state, action) =>
  action.type === "add"
    ? { todos: [...state.todos, { id: state.nextId, title: action.title, completed: false }], nextId: state.nextId + 1 }
    : state;

// Wrap any reducer to add history
function undoable(reducer) {
  return (history, action) => {
    const { past, present, future } = history;
    if (action.type === "undo") {
      if (past.length === 0) return history;
      return { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] };
    }
    if (action.type === "redo") {
      if (future.length === 0) return history;
      return { past: [...past, present], present: future[0], future: future.slice(1) };
    }
    const next = reducer(present, action);
    if (next === present) return history;      // no-op: do not record
    return { past: [...past, present], present: next, future: [] };
  };
}

const reducer = undoable(todoReducer);
let h = { past: [], present: { todos: [], nextId: 1 }, future: [] };
h = reducer(h, { type: "add", title: "A" });
h = reducer(h, { type: "add", title: "B" });
const titles = () => h.present.todos.map((t) => t.title).join(",") || "(empty)";

h = reducer(h, { type: "undo" });  console.log(titles());
h = reducer(h, { type: "undo" });  console.log(titles());
h = reducer(h, { type: "redo" });  console.log(titles());
h = reducer(h, { type: "add", title: "C" }); console.log(titles(), "| can redo:", h.future.length > 0);`,
      expectedOutput: `A
(empty)
A
A,C | can redo: false`,
      explanation: "Undo is just \"go back to the previous state object\". This only works because the reducer never mutates: every entry in `past` is an intact snapshot. A new action after undo clears `future`, matching how editors behave. The wrapper is generic: it adds history to *any* reducer.",
    },
    {
      id: "todo-persist",
      title: "Versioned persistence with migration",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const EMPTY = { todos: [], nextId: 1 };

function serialize(state) {
  return JSON.stringify({ version: 2, todos: state.todos });
}

function loadTodos(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { return EMPTY; }
  if (!data || typeof data !== "object") return EMPTY;
  let todos;
  if (data.version === 2 && Array.isArray(data.todos)) todos = data.todos;
  else if (data.version === 1 && Array.isArray(data.items)) {
    todos = data.items.map((item, i) => ({ id: i + 1, title: item.text, completed: item.done }));
  } else return EMPTY;
  todos = todos.filter((t) => Number.isInteger(t.id) && typeof t.title === "string" && t.title.trim() && typeof t.completed === "boolean");
  return { todos, nextId: todos.reduce((max, t) => Math.max(max, t.id), 0) + 1 };
}

const saved = serialize({ todos: [{ id: 7, title: "Ship it", completed: false }], nextId: 8 });
console.log(saved);
console.log(loadTodos(saved).nextId);
console.log(loadTodos('{"version":1,"items":[{"text":"Old","done":true}]}').todos[0]);
console.log(loadTodos("{not json").todos.length, loadTodos(null).todos.length);`,
      expectedOutput: `{"version":2,"todos":[{"id":7,"title":"Ship it","completed":false}]}
8
{ id: 1, title: 'Old', completed: true }
0 0`,
      explanation: "The saved payload carries a `version`, so the loader can recognise and migrate data written by an older release (v1 used `text`/`done`). Corrupt JSON returns an empty state instead of crashing the app on startup, and `nextId` is recomputed from the data so new ids never collide with saved ones. Note `JSON.parse(null)` returns `null` (it is stringified to \"null\"), which the object check handles.",
    },
    {
      id: "todo-dom",
      title: "Real-world: the DOM shell",
      level: "real-world",
      language: "javascript",
      code: `import { todoReducer, visibleTodos, remainingLabel, loadTodos, serialize } from "./core.js";

let state = loadTodos(localStorage.getItem("todos"));
const list = document.querySelector("#todo-list");
const counter = document.querySelector("#remaining");

function dispatch(action) {
  const next = todoReducer(state, action);
  if (next === state) return;           // nothing changed: skip save and render
  state = next;
  localStorage.setItem("todos", serialize(state));
  render();
}

function render() {
  const filter = location.hash.replace("#/", "") || "all";
  list.replaceChildren(
    ...visibleTodos(state.todos, filter).map((todo) => {
      const li = document.createElement("li");
      li.dataset.id = todo.id;
      li.classList.toggle("completed", todo.completed);
      const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: todo.completed });
      const label = document.createElement("span");
      label.textContent = todo.title;  // textContent: titles can never inject HTML
      const del = Object.assign(document.createElement("button"), { className: "destroy", ariaLabel: "Delete" });
      li.append(box, label, del);
      return li;
    }),
  );
  counter.textContent = remainingLabel(state.todos);
}

list.addEventListener("click", (e) => {
  const id = Number(e.target.closest("li")?.dataset.id);
  if (e.target.matches("input[type=checkbox]")) dispatch({ type: "toggle", id });
  if (e.target.matches("button.destroy")) dispatch({ type: "remove", id });
});
document.querySelector("#new-todo").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { dispatch({ type: "add", title: e.target.value }); e.target.value = ""; }
});
window.addEventListener("hashchange", render);
render();`,
      explanation: "Runs in a browser, not in the sandbox. Observable behaviour: typing a title and pressing Enter appends it; ticking the checkbox strikes it through and the counter drops; reloading the page restores the list; switching `#/active` in the URL filters without touching stored data. All logic lives in the imported pure functions; this file only translates events into actions and state into DOM.",
    },
  ],

  internals: `### Why immutability makes change detection cheap

When the reducer copies only the path it changes (new state object, new \`todos\` array, new object for the edited to-do), every **unchanged** to-do keeps its identity. A renderer can then compare references (\`prev === next\`) instead of deep-comparing data. React's \`memo\`, Redux's \`useSelector\` and many virtual-DOM libraries rely on exactly this. Structural sharing also keeps undo history cheap: snapshots share all unchanged objects.

### What localStorage actually stores

\`localStorage\` stores **strings only**, synchronously, per origin, typically with about 5 MiB of quota. \`setItem\` can throw \`QuotaExceededError\` (and in some private-browsing modes), so wrap saves in \`try/catch\`. Because access is synchronous and blocks the main thread, save small payloads and avoid saving on every keystroke of a long text field; debounce instead.

### Ids

\`nextId\` lives in state so that replaying the same actions always produces the same ids, a property called *determinism*. Determinism is what makes reducer tests and time-travel debugging reliable; \`Math.random()\` or \`Date.now()\` inside a reducer break it.`,

  mistakes: [
    {
      title: "Mutating state inside the reducer",
      explanation: "Mutating breaks undo history, reference-equality change detection and any test that reuses the initial state. The bug is often invisible until a feature depends on old snapshots.",
      wrong: { language: "javascript", code: `case "toggle": {
  const todo = state.todos.find((t) => t.id === action.id);
  todo.completed = !todo.completed; // mutates the previous state!
  return state;
}` },
      right: { language: "javascript", code: `case "toggle":
  return { ...state, todos: state.todos.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t)) };` },
    },
    {
      title: "Using array indexes as ids",
      explanation: "After removing item 0, every other item's index shifts, so a click handler holding index 2 now toggles the wrong to-do. Use stable ids.",
    },
    {
      title: "Trusting saved data",
      explanation: "`JSON.parse(localStorage.getItem(\"todos\")).todos.map(...)` crashes on first launch (null), on corrupted data and after a schema change. A crash on load means the user can never open the app again until they clear storage.",
      wrong: { language: "javascript", code: `const state = JSON.parse(localStorage.getItem("todos"));
render(state.todos); // TypeError when nothing is saved yet` },
      right: { language: "javascript", code: `const state = loadTodos(localStorage.getItem("todos")); // validates, migrates, falls back` },
    },
    {
      title: "Rendering user titles with innerHTML",
      explanation: "A title like `<img src=x onerror=alert(1)>` executes script. Use `textContent` or `createElement` for user-supplied strings.",
    },
  ],

  bestPractices: [
    "Keep the reducer pure and deterministic: no DOM, no storage, no `Date.now()` or `Math.random()` inside it.",
    "Return the same state object for no-op actions so the shell can skip saving and rendering.",
    "Derive counters and filtered lists with selectors instead of storing them.",
    "Version persisted data and write a tolerant loader with explicit migrations.",
    "Use one delegated listener on the list and `data-id` attributes for item actions.",
    "Write tests as action sequences replayed with `reduce`; they read like user stories.",
  ],

  interview: [
    {
      question: "What makes a reducer \"pure\" and why does it matter?",
      answer: "Its output depends only on its inputs (state and action), and it has no side effects: it does not mutate the inputs, perform I/O, or read clocks/randomness. Purity makes it trivially testable, lets you replay actions deterministically (time travel, undo), enables cheap reference-equality change detection and lets the same logic run anywhere.",
      level: "intermediate",
    },
    {
      question: "Where should the current filter (All/Active/Completed) live?",
      answer: "It is view state, not domain data, so it belongs in the URL (hash or query string) or UI state, not in the persisted to-do list. Keeping it in the URL makes it bookmarkable, shareable and compatible with the back button, and it keeps persisted data minimal.",
      level: "intermediate",
    },
    {
      question: "How do you evolve the format of data already saved in users' browsers?",
      answer: "Store a version number with the payload. On load, parse defensively, run migrations from older versions to the current one step by step, validate each record, and fall back to a safe default if the data cannot be understood. Never let a load failure crash startup.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "todo-ex-visible",
      title: "Selectors: visible todos and the counter",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `visibleTodos(todos, filter)` (filter is `\"all\"`, `\"active\"` or `\"completed\"`; anything else behaves like `\"all\"`) and `remainingLabel(todos)` which returns `\"1 item left\"`, `\"0 items left\"`, `\"3 items left\"` and so on.",
      requirements: ["Do not mutate the input array", "Unknown filters fall back to all", "Singular only for exactly 1"],
      input: `visibleTodos([{ id: 1, title: "a", completed: true }], "active")`,
      expectedOutput: "[]",
      starter: `function visibleTodos(todos, filter) {
  return todos;
}

function remainingLabel(todos) {
  return "";
}
`,
      hints: ["Map each filter name to a predicate function.", "Count active todos with `filter(...).length`, then choose \"item\" or \"items\"."],
      tests: [
        { description: "active filter", call: `visibleTodos([{ id: 1, title: "a", completed: true }, { id: 2, title: "b", completed: false }], "active").map((t) => t.id)`, expected: [2] },
        { description: "completed filter", call: `visibleTodos([{ id: 1, title: "a", completed: true }, { id: 2, title: "b", completed: false }], "completed").map((t) => t.id)`, expected: [1] },
        { description: "singular label", call: `remainingLabel([{ id: 1, title: "a", completed: false }, { id: 2, title: "b", completed: true }])`, expected: "1 item left" },
        { description: "zero is plural", call: `remainingLabel([])`, expected: "0 items left" },
        { description: "unknown filter shows all", call: `visibleTodos([{ id: 1, title: "a", completed: true }, { id: 2, title: "b", completed: false }], "weird").length`, expected: 2, hidden: true },
      ],
      solution: `const FILTERS = {
  all: () => true,
  active: (t) => !t.completed,
  completed: (t) => t.completed,
};

function visibleTodos(todos, filter) {
  return todos.filter(FILTERS[filter] ?? FILTERS.all);
}

function remainingLabel(todos) {
  const n = todos.filter(FILTERS.active).length;
  return n + (n === 1 ? " item left" : " items left");
}`,
      explanation: "A lookup table of predicates keeps the selector a one-liner and makes adding a filter a data change. `??` provides the fallback for unknown names. `filter` always returns a new array, so the input is untouched.",
    },
    {
      kind: "code",
      id: "todo-ex-reducer",
      title: "Implement the full to-do reducer",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`todoReducer(state, action)\` for state \`{ todos: [{ id, title, completed }], nextId }\` supporting:

- \`add\` (\`title\` trimmed; empty after trim → return the **same** state; new to-do gets \`id: nextId\`, then \`nextId\` increments)
- \`toggle\` (\`id\`), \`remove\` (\`id\`)
- \`edit\` (\`id\`, \`title\`): trims; an empty title removes the to-do
- \`clearCompleted\`
- \`toggleAll\`: if every to-do is completed, mark all active; otherwise mark all completed
- unknown actions return the same state object.

The reducer must never mutate \`state\` or the to-do objects in it.`,
      requirements: ["Pure and immutable", "Same object returned for no-ops", "All seven behaviours implemented"],
      input: `[{ type: "add", title: " Milk " }].reduce(todoReducer, { todos: [], nextId: 1 })`,
      expectedOutput: `{ todos: [{ id: 1, title: "Milk", completed: false }], nextId: 2 }`,
      starter: `function todoReducer(state, action) {
  switch (action.type) {
    default:
      return state;
  }
}
`,
      hints: [
        "Use `map` to update one to-do and `filter` to remove; spread `...state` to keep `nextId`.",
        "For `edit`, trim first: if empty, behave like `remove`; otherwise map the title.",
        "For `toggleAll`, compute `const allDone = state.todos.every((t) => t.completed)` and set `completed: !allDone` on every to-do.",
      ],
      tests: [
        { description: "add trims and assigns ids", call: `[{ type: "add", title: " Milk " }, { type: "add", title: "Eggs" }].reduce(todoReducer, { todos: [], nextId: 1 })`, expected: { todos: [{ id: 1, title: "Milk", completed: false }, { id: 2, title: "Eggs", completed: false }], nextId: 3 } },
        { description: "toggle and remove", call: `[{ type: "add", title: "a" }, { type: "add", title: "b" }, { type: "toggle", id: 2 }, { type: "remove", id: 1 }].reduce(todoReducer, { todos: [], nextId: 1 }).todos`, expected: [{ id: 2, title: "b", completed: true }] },
        { description: "edit trims; empty edit removes", call: `[{ type: "add", title: "a" }, { type: "add", title: "b" }, { type: "edit", id: 1, title: "  A!  " }, { type: "edit", id: 2, title: "  " }].reduce(todoReducer, { todos: [], nextId: 1 }).todos`, expected: [{ id: 1, title: "A!", completed: false }] },
        { description: "clearCompleted", call: `[{ type: "add", title: "a" }, { type: "add", title: "b" }, { type: "toggle", id: 1 }, { type: "clearCompleted" }].reduce(todoReducer, { todos: [], nextId: 1 }).todos.map((t) => t.title)`, expected: ["b"] },
        { description: "toggleAll marks all completed, then all active", call: `(() => { let s = [{ type: "add", title: "a" }, { type: "add", title: "b" }, { type: "toggle", id: 1 }].reduce(todoReducer, { todos: [], nextId: 1 }); s = todoReducer(s, { type: "toggleAll" }); const first = s.todos.map((t) => t.completed); s = todoReducer(s, { type: "toggleAll" }); return [first, s.todos.map((t) => t.completed)]; })()`, expected: [[true, true], [false, false]] },
        { description: "no-op actions return the same object", call: `(() => { const s = { todos: [], nextId: 1 }; return [todoReducer(s, { type: "add", title: "   " }) === s, todoReducer(s, { type: "nope" }) === s]; })()`, expected: [true, true], hidden: true },
        { description: "does not mutate the previous state", call: `(() => { const s = { todos: [{ id: 1, title: "a", completed: false }], nextId: 2 }; const frozen = JSON.stringify(s); todoReducer(s, { type: "toggle", id: 1 }); todoReducer(s, { type: "edit", id: 1, title: "z" }); todoReducer(s, { type: "add", title: "b" }); todoReducer(s, { type: "toggleAll" }); return JSON.stringify(s) === frozen; })()`, expected: true, hidden: true },
      ],
      solution: `function todoReducer(state, action) {
  switch (action.type) {
    case "add": {
      const title = action.title.trim();
      if (!title) return state;
      return {
        ...state,
        todos: [...state.todos, { id: state.nextId, title, completed: false }],
        nextId: state.nextId + 1,
      };
    }
    case "toggle":
      return { ...state, todos: state.todos.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t)) };
    case "remove":
      return { ...state, todos: state.todos.filter((t) => t.id !== action.id) };
    case "edit": {
      const title = action.title.trim();
      if (!title) return todoReducer(state, { type: "remove", id: action.id });
      return { ...state, todos: state.todos.map((t) => (t.id === action.id ? { ...t, title } : t)) };
    }
    case "clearCompleted":
      return { ...state, todos: state.todos.filter((t) => !t.completed) };
    case "toggleAll": {
      const allDone = state.todos.every((t) => t.completed);
      return { ...state, todos: state.todos.map((t) => ({ ...t, completed: !allDone })) };
    }
    default:
      return state;
  }
}`,
      explanation: "Every case builds new arrays and objects with `map`, `filter` and spread, so previous states stay intact (verified by the hidden test that snapshots the input with `JSON.stringify`). Delegating the empty-edit case to the `remove` case keeps one implementation of removal. No-ops return `state` itself, so callers can detect \"nothing changed\" with `===`.",
    },
    {
      kind: "code",
      id: "todo-ex-load",
      title: "Load and migrate saved todos",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`loadTodos(raw)\` where \`raw\` is the string read from \`localStorage\` (or \`null\`). Return \`{ todos, nextId }\`:

- \`null\`, invalid JSON, non-objects or unknown versions → \`{ todos: [], nextId: 1 }\`
- version 2: \`{ version: 2, todos: [{ id, title, completed }] }\`
- version 1 (old release): \`{ version: 1, items: [{ text, done }] }\` → ids \`1..n\` in order, \`title = text\`, \`completed = done\`
- drop records whose \`id\` is not an integer, whose \`title\` is not a non-empty string (after trim) or whose \`completed\` is not a boolean
- \`nextId\` = highest kept id + 1 (1 when empty).`,
      requirements: ["Never throw", "Migrate v1 to the v2 shape", "Validate each record", "Recompute nextId"],
      input: `loadTodos('{"version":1,"items":[{"text":"Old","done":true}]}')`,
      expectedOutput: `{ todos: [{ id: 1, title: "Old", completed: true }], nextId: 2 }`,
      starter: `function loadTodos(raw) {
  const data = JSON.parse(raw);
  return { todos: data.todos, nextId: data.todos.length + 1 };
}
`,
      hints: [
        "Wrap `JSON.parse` in try/catch and check `data && typeof data === \"object\"`.",
        "Normalise v1 into v2-shaped todos first, then run one validation `filter` for both versions.",
        "Compute `nextId` with `reduce((max, t) => Math.max(max, t.id), 0) + 1`.",
      ],
      tests: [
        { description: "v2 data loads and nextId is max id + 1", call: `loadTodos('{"version":2,"todos":[{"id":4,"title":"a","completed":false},{"id":9,"title":"b","completed":true}]}')`, expected: { todos: [{ id: 4, title: "a", completed: false }, { id: 9, title: "b", completed: true }], nextId: 10 } },
        { description: "v1 data is migrated", call: `loadTodos('{"version":1,"items":[{"text":"Old","done":true},{"text":"Older","done":false}]}')`, expected: { todos: [{ id: 1, title: "Old", completed: true }, { id: 2, title: "Older", completed: false }], nextId: 3 } },
        { description: "null gives an empty state", call: `loadTodos(null)`, expected: { todos: [], nextId: 1 } },
        { description: "corrupt JSON gives an empty state", call: `loadTodos("{oops")`, expected: { todos: [], nextId: 1 } },
        { description: "unknown version gives an empty state", call: `loadTodos('{"version":3,"todos":[]}')`, expected: { todos: [], nextId: 1 }, hidden: true },
        { description: "malformed records are dropped", call: `loadTodos('{"version":2,"todos":[{"id":"1","title":"a","completed":false},{"id":2,"title":"  ","completed":false},{"id":3,"title":"ok","completed":"no"},{"id":5,"title":"good","completed":true}]}')`, expected: { todos: [{ id: 5, title: "good", completed: true }], nextId: 6 }, hidden: true },
        { description: "a JSON array is not a valid payload", call: `loadTodos("[1,2]")`, expected: { todos: [], nextId: 1 }, hidden: true },
      ],
      solution: `function loadTodos(raw) {
  const empty = { todos: [], nextId: 1 };
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (!data || typeof data !== "object") return empty;

  let todos;
  if (data.version === 2 && Array.isArray(data.todos)) {
    todos = data.todos;
  } else if (data.version === 1 && Array.isArray(data.items)) {
    todos = data.items.map((item, i) => ({ id: i + 1, title: item?.text, completed: item?.done }));
  } else {
    return empty;
  }

  todos = todos.filter(
    (t) =>
      t &&
      Number.isInteger(t.id) &&
      typeof t.title === "string" &&
      t.title.trim() !== "" &&
      typeof t.completed === "boolean",
  );
  const nextId = todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
  return { todos, nextId };
}`,
      explanation: "The loader treats storage as untrusted input: parse errors, wrong types and unknown versions all lead to a safe default rather than an exception during startup. Migrating v1 into the v2 shape first means validation is written once. Recomputing `nextId` from the data guarantees new todos never reuse an existing id. An array passes the `typeof === \"object\"` check but has no `version`, so it falls through to the default.",
    },
  ],

  quiz: [
    {
      id: "todo-q-mutation",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Undo stops working after toggling a to-do. Which reducer line is the cause?",
      code: { language: "javascript", code: `case "toggle":
  const todos = state.todos.slice();
  const t = todos.find((x) => x.id === action.id);
  t.completed = !t.completed;
  return { ...state, todos };` },
      options: ["`state.todos.slice()` does not copy the array", "`t.completed = !t.completed` mutates an object shared with the previous state", "Spreading `...state` loses `nextId`", "`find` returns a copy, so nothing changes"],
      answer: 1,
      optionNotes: ["`slice()` does copy the array, but only shallowly.", null, "Spread keeps every property, including `nextId`.", "`find` returns the same object reference stored in the array."],
      explanation: "`slice` creates a new array that still contains the *same* to-do objects. Mutating one changes the snapshot held in undo history too. Replace the to-do with `{ ...t, completed: !t.completed }`.",
    },
    {
      id: "todo-q-derived",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Storing `remainingCount` in state alongside `todos` is a good idea because it avoids recomputing it.",
      answer: false,
      explanation: "It creates two sources of truth that can drift apart. Counting a list of todos is cheap; derive it with a selector.",
    },
    {
      id: "todo-q-noop",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why should `todoReducer(state, { type: \"add\", title: \"   \" })` return `state` itself rather than `{ ...state }`?",
      options: ["Spreading would throw an error", "Callers can detect \"no change\" with `===` and skip saving/rendering", "It uses less memory in all cases", "`{ ...state }` would lose the todos"],
      answer: 1,
      explanation: "Returning the same reference signals that nothing changed. The shell (or React, or a memoised selector) can bail out cheaply with a reference comparison.",
    },
    {
      id: "todo-q-storage",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which situations must `loadTodos` handle without throwing? (Select all that apply)",
      options: ["First launch: nothing saved yet (`null`)", "Corrupted JSON", "Data saved by an older app version", "The user has 1,000 valid todos"],
      answers: [0, 1, 2],
      explanation: "A thousand valid todos is normal input. The other three are real-world failure cases; failing on them would crash the app on every startup.",
    },
    {
      id: "todo-q-ids",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `Element` method finds the nearest ancestor (or self) matching a selector, used to find the clicked `<li>` in a delegated handler?",
      accepted: ["closest", "closest()", "element.closest", "Element.closest"],
      explanation: "`event.target.closest(\"li\")` walks up from the clicked node to the list item, which carries `data-id`.",
    },
  ],

  recap: [
    "State is plain data changed only by dispatching actions to a pure reducer.",
    "Use `map`/`filter`/spread for immutable updates; return the same state for no-ops.",
    "Derive filtered lists and counters with selectors; keep the filter in the URL.",
    "Persist a versioned payload and load it defensively with migrations and validation.",
    "The DOM shell translates events to actions and state to DOM, using event delegation and `textContent`.",
  ],

  flashcards: [
    { id: "todo-fc-reducer", kind: "definition", front: "What is a reducer?", back: "A pure function `(state, action) → newState` that describes every possible state change in one place." },
    { id: "todo-fc-immut", kind: "mistake", front: "Why is `state.todos.slice()` then `t.completed = …` still a mutation?", back: "`slice` is shallow: the new array holds the same to-do objects, so changing one changes the previous state too." },
    { id: "todo-fc-derived", kind: "concept", front: "What is derived state?", back: "Values computed from the source data on demand (counts, filtered lists) instead of being stored and kept in sync." },
    { id: "todo-fc-version", kind: "interview", front: "How do you make persisted client data forward-compatible?", back: "Save a `version` field, migrate old versions on load, validate records, and fall back to a safe default." },
  ],

  references: [
    { label: "MDN: Window.localStorage", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage" },
    { label: "MDN: Array.prototype.reduce()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce" },
    { label: "MDN: Intl.PluralRules", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules" },
    { label: "TodoMVC application specification", url: "https://github.com/tastejs/todomvc/blob/master/app-spec.md" },
  ],
};

export default todoApp;
