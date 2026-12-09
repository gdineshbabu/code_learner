import type { Project } from "@/types/content";

const todoApp: Project = {
  slug: "todo-app",
  title: "Todo Application",
  difficulty: "easy",
  tier: "beginner",
  summary:
    "Build a React + TypeScript todo app with filters, inline editing, drag-free reordering, persistence and full test coverage — the classic project done properly.",
  description: `Every developer has built a todo list; very few have built one that is **well structured, accessible and tested**. This project uses the familiar domain so that all your attention goes to the engineering: modelling state with a reducer, deriving data instead of duplicating it, persisting to \`localStorage\`, and testing behaviour the way a user experiences it.

You will build it with **React + TypeScript** (via Vite). Tasks can be added, edited inline, completed, deleted, filtered (all / active / completed) and cleared in bulk. The filter lives in the URL hash so it survives reloads and can be bookmarked.

> [!TIP]
> If you have not learned React yet, build version 1 in vanilla JavaScript first (one \`render()\` function that rebuilds the list from state), then port it. Comparing the two is a great way to see what React actually does for you.`,
  technologies: ["React 19", "TypeScript", "Vite", "CSS Modules", "Vitest", "React Testing Library", "Playwright (optional)"],
  courses: ["react", "typescript", "javascript", "html", "css"],
  objectives: [
    "Model application state with `useReducer` and typed, discriminated-union actions",
    "Derive filtered lists and counters from a single source of truth instead of storing duplicates",
    "Build accessible forms and lists (labels, checkboxes, keyboard editing, focus management)",
    "Persist and rehydrate state from `localStorage` with a custom hook",
    "Sync UI state (the active filter) with the URL",
    "Test components by user behaviour with React Testing Library",
  ],
  features: [
    "Add a todo with Enter; empty or whitespace-only titles are rejected",
    "Toggle completion with a real checkbox",
    "Double-click (or press Enter on the focused item's edit button) to edit inline; Enter saves, Escape cancels, saving empty text deletes",
    "Delete individual todos",
    "Filters: All, Active, Completed — reflected in the URL hash (`#/active`)",
    "\"Toggle all\" checkbox and \"Clear completed\" button",
    "Live counter: \"3 items left\" with correct pluralisation",
    "Persistence in `localStorage` across reloads",
  ],
  steps: [
    {
      title: "Scaffold and define the types",
      detail: `\`\`\`bash
npm create vite@latest todo-app -- --template react-ts
cd todo-app && npm install
npm install -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
\`\`\`

Start with the data model, not the UI:

\`\`\`ts
export type Todo = { id: string; title: string; completed: boolean; createdAt: number };
export type Filter = "all" | "active" | "completed";

export type Action =
  | { type: "added"; title: string }
  | { type: "toggled"; id: string }
  | { type: "edited"; id: string; title: string }
  | { type: "deleted"; id: string }
  | { type: "toggledAll"; completed: boolean }
  | { type: "clearedCompleted" };
\`\`\`

Use \`crypto.randomUUID()\` for ids. Never use the array index as an id or React key — it breaks as soon as items are deleted or reordered.`,
    },
    {
      title: "Write the reducer (and test it first)",
      detail: `The reducer is a pure function: easiest to test and the heart of the app.

\`\`\`ts
export function todosReducer(state: Todo[], action: Action): Todo[] {
  switch (action.type) {
    case "added": {
      const title = action.title.trim();
      if (!title) return state;
      return [...state, { id: crypto.randomUUID(), title, completed: false, createdAt: Date.now() }];
    }
    case "toggled":
      return state.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t));
    case "edited": {
      const title = action.title.trim();
      return title
        ? state.map((t) => (t.id === action.id ? { ...t, title } : t))
        : state.filter((t) => t.id !== action.id);
    }
    // ...deleted, toggledAll, clearedCompleted
  }
}
\`\`\`

> [!WARNING]
> Never mutate: \`state.push(...)\` or \`todo.completed = true\` will make React skip re-renders because the reference did not change.`,
    },
    {
      title: "Persist with a custom hook",
      detail: `Wrap \`useReducer\` in a hook that loads initial state lazily and saves on change:

\`\`\`ts
export function usePersistentTodos(key = "todos") {
  const [todos, dispatch] = useReducer(todosReducer, undefined, () => {
    try { return JSON.parse(localStorage.getItem(key) ?? "[]") as Todo[]; }
    catch { return []; }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(todos)); }, [key, todos]);
  return [todos, dispatch] as const;
}
\`\`\`

The third argument of \`useReducer\` (the *init function*) means \`localStorage\` is only read once, not on every render.`,
    },
    {
      title: "Build the components",
      detail: `Suggested component tree:

- \`App\` — owns state via \`usePersistentTodos\`, reads the filter.
- \`NewTodoForm\` — a \`<form>\` with a labelled input; \`onSubmit\` dispatches \`added\` and clears the input.
- \`TodoList\` — receives the *already filtered* list.
- \`TodoItem\` — checkbox, title, edit and delete buttons; local \`isEditing\` state.
- \`Footer\` — counter, filter links, clear-completed.

Keep \`isEditing\` and the draft title as **local** state in \`TodoItem\`: no other component needs them. Lift state only when two components need it.`,
    },
    {
      title: "Derive, don't duplicate",
      detail: `Do not store \`activeCount\` or \`visibleTodos\` in state — compute them during render:

\`\`\`ts
const visible = todos.filter((t) =>
  filter === "active" ? !t.completed : filter === "completed" ? t.completed : true
);
const activeCount = todos.filter((t) => !t.completed).length;
const label = \`\${activeCount} \${activeCount === 1 ? "item" : "items"} left\`;
\`\`\`

For a few hundred items this is instant. Reach for \`useMemo\` only if profiling shows a problem.`,
    },
    {
      title: "Sync the filter with the URL hash",
      detail: `Write a small \`useHashFilter()\` hook that reads \`location.hash\`, listens to \`hashchange\`, and returns a valid \`Filter\` (defaulting to \`"all"\` for anything unknown). Filter links are plain \`<a href="#/active">\` elements, so back/forward buttons work for free.

Validate the hash: treat it as untrusted input and map it through an allow-list rather than casting it.`,
    },
    {
      title: "Accessibility and focus management",
      detail: `- Every input needs a label (visually hidden is fine: a \`.sr-only\` class).
- When editing starts, focus the edit input (\`ref.current?.focus()\` in an effect); when it ends, return focus to the edit button.
- Announce the counter in a \`<span aria-live="polite">\`.
- Ensure buttons are \`<button>\` elements, not clickable \`<div>\`s, and that delete buttons have an accessible name that includes the todo title (e.g. "Delete Buy milk"), not just an icon.

Check with the keyboard only: you should be able to add, edit, complete and delete without a mouse.`,
    },
    {
      title: "Test behaviour",
      detail: `Configure Vitest with \`environment: "jsdom"\` and a setup file importing \`@testing-library/jest-dom/vitest\`. Test like a user:

\`\`\`tsx
it("adds and completes a todo", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText(/new todo/i), "Buy milk{Enter}");
  await user.click(screen.getByRole("checkbox", { name: /buy milk/i }));
  expect(screen.getByText(/0 items left/i)).toBeInTheDocument();
});
\`\`\`

Clear \`localStorage\` in \`beforeEach\` so tests do not leak state into each other.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
todo-app/
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── todos/
│   │   ├── types.ts
│   │   ├── reducer.ts
│   │   ├── reducer.test.ts
│   │   ├── usePersistentTodos.ts
│   │   └── useHashFilter.ts
│   └── components/
│       ├── NewTodoForm.tsx
│       ├── TodoList.tsx
│       ├── TodoItem.tsx
│       ├── Footer.tsx
│       └── App.test.tsx
├── vitest.config.ts
└── e2e/todo.spec.ts          # optional Playwright test
\`\`\`

### Commands

\`\`\`bash
npm create vite@latest todo-app -- --template react-ts
cd todo-app && npm install
npm install -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom
npm run dev
npx vitest
\`\`\`

### Libraries

- **React + TypeScript** — typed actions make impossible states unrepresentable.
- **Vitest + jsdom** — fast unit/component tests with no browser.
- **React Testing Library + user-event** — tests interact through roles and labels, which also verifies accessibility.
- No state library: \`useReducer\` is exactly enough here.`,
  acceptanceCriteria: [
    "Submitting an empty or whitespace-only title does not create a todo",
    "Editing a todo and saving empty text deletes it; pressing Escape restores the original title",
    "Visiting `#/completed` directly shows only completed todos and highlights the Completed filter",
    "Counter text reads \"1 item left\" / \"2 items left\" correctly",
    "Todos and their completion state survive a full page reload",
    "Corrupted JSON in `localStorage` does not crash the app (it starts empty)",
    "The whole app is operable with the keyboard alone, and every control has an accessible name",
    "No component stores derived data (filtered list or counts) in state",
  ],
  testing: [
    "Unit tests for every reducer action, including no-op cases (empty title, unknown id)",
    "Component tests with React Testing Library: add, toggle, edit (save/cancel), delete, filter, clear completed",
    "A test that pre-seeds `localStorage` and asserts the todos render on mount",
    "Optional Playwright e2e: add three todos, complete one, reload, verify state and URL filter",
    "Run `npx tsc --noEmit` in CI — the project must type-check with `strict: true`",
  ],
  architecture: `Single source of truth (the reducer state) flows down; user intent flows up as typed actions.

\`\`\`text
             localStorage ◀──── useEffect (save)
                  │ init
                  ▼
 ┌─────────────────────────────────────┐
 │ App  [todos, dispatch] + filter     │◀── useHashFilter (location.hash)
 └──────┬───────────────┬──────────────┘
        │ dispatch      │ visible = derive(todos, filter)
        ▼               ▼
  NewTodoForm      TodoList ──▶ TodoItem (local isEditing)
                        Footer (counts, filter links)
\`\`\`

| Piece | Kind | Why |
|---|---|---|
| \`todos\` | reducer state | shared by list, footer, toggle-all |
| \`filter\` | URL hash | shareable, survives reload |
| \`isEditing\`, draft | local state | only one item cares |
| \`visible\`, \`activeCount\` | derived | never out of sync |`,
  challenges: [
    "Add drag-and-drop reordering with keyboard support (store an explicit `order` field)",
    "Add due dates and sort/group by overdue, today and later",
    "Sync across browser tabs using the `storage` event or `BroadcastChannel`",
    "Add undo for delete with a 5-second toast",
    "Replace localStorage with a small Express + SQLite/Postgres REST API and handle optimistic updates and rollback",
  ],
  estimatedHours: 10,
};

export default todoApp;
