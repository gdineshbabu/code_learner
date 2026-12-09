import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: Zustand                                                            */
/* -------------------------------------------------------------------------- */

const zustand: Lesson = {
  slug: "zustand",
  title: "Zustand: Minimal Global State with Selectors",
  level: "advanced",
  minutes: 40,
  summary: "Create global stores with Zustand 5, subscribe to precise slices with selectors and useShallow, add persist/devtools/immer middleware, split stores into slices and use them outside React.",
  objectives: [
    "Create a typed Zustand 5 store and read it with selectors",
    "Explain why selectors returning new objects cause re-renders or loops, and fix them with `useShallow`",
    "Apply `persist`, `devtools` and `immer` middleware and the slices pattern",
    "Read and update a store outside React and build a vanilla store",
  ],
  keyConcepts: ["Store", "Selector", "set / get", "Shallow merge", "useShallow", "useSyncExternalStore", "Middleware", "persist", "Slices pattern", "Vanilla store"],

  what: `**Zustand** ("state" in German) is a small (~1 KB) state-management library. A store is created with \`create\`, which returns a **hook**. Components call that hook with a **selector** to read exactly the piece of state they need:

\`\`\`tsx
const useCartStore = create<CartState>()((set) => ({
  items: [],
  add: (item) => set((s) => ({ items: [...s.items, item] })),
}));

const count = useCartStore((s) => s.items.length);
\`\`\`

There is no provider, no action types and no reducers. State and the functions that change it live in the same object. This lesson targets **Zustand 5**, which requires React 18+ and uses React's \`useSyncExternalStore\`.`,

  why: `Context re-renders **every** consumer whenever its value changes, and lifting state to the root causes prop drilling. Redux solves both but brings ceremony that many apps don't need.

Zustand gives you:

- **Fine-grained subscriptions:** a component re-renders only when the value its selector returns changes.
- **No provider:** stores are modules, so any component (or non-React code like a WebSocket handler) can import them.
- **Escape hatches:** \`getState\`/\`setState\`/\`subscribe\` work outside React for event handlers, tests and transient updates (60 fps animations) that should not re-render at all.

Typical uses: UI state shared across distant components (cart, sidebar, editor selection, wizard steps), client-side caches of local data, and app-wide preferences. Server data (lists fetched from an API) belongs in TanStack Query instead.`,

  how: `Under the hood a Zustand store is a **closure** holding \`state\` and a \`Set\` of listeners:

1. \`set(partial)\` computes the next state. If \`partial\` is a function it is called with the current state. The result is **shallowly merged** into the state (\`Object.assign({}, state, next)\`) unless you pass \`replace = true\`.
2. If the new state is not \`Object.is\`-equal to the old one, every listener is called with \`(state, previousState)\`.
3. The React hook \`useStore(api, selector)\` calls \`useSyncExternalStore(api.subscribe, () => selector(api.getState()))\`. On each store change React re-runs the selector and **re-renders the component only if the selected value changed** (compared with \`Object.is\`).

The returned hook (\`useCartStore\`) also exposes the API: \`useCartStore.getState()\`, \`useCartStore.setState()\`, \`useCartStore.subscribe()\`.`,

  subtopics: [
    {
      title: "Creating a store with create",
      body: `In TypeScript, use the **curried** form \`create<State>()(initializer)\` so middleware types can be inferred. The initializer receives \`set\`, \`get\` and the store API. Actions are just functions stored in state; they use \`set\` to update and \`get\` to read the latest state.

> [!NOTE]
> Zustand 5 removed the default export (\`import create from "zustand"\` no longer works; use \`import { create } from "zustand"\`) and dropped support for React versions before 18.`,
      code: {
        language: "tsx",
        code: `import { create } from "zustand";

type BearState = {
  bears: number;
  increase: (by: number) => void;
  reset: () => void;
};

export const useBearStore = create<BearState>()((set, get) => ({
  bears: 0,
  increase: (by) => set((state) => ({ bears: state.bears + by })),
  reset: () => {
    if (get().bears !== 0) set({ bears: 0 });
  },
}));`,
      },
    },
    {
      title: "Selectors and useShallow",
      body: `A selector should return the **smallest value** the component needs. Primitives and stable references (functions defined in the store, existing arrays) compare equal across renders, so they are safe.

A selector that builds a **new object or array** (\`(s) => ({ a: s.a, b: s.b })\` or \`s.items.filter(...)\`) returns a fresh reference every time. In Zustand 5 this makes \`useSyncExternalStore\` see a "changed" snapshot on every check, which causes **"Maximum update depth exceeded"** errors. (In v4 it "only" caused unnecessary re-renders.) Wrap such selectors in \`useShallow\`, which keeps the previous reference when the new value is shallowly equal.`,
      code: {
        language: "tsx",
        code: `import { useShallow } from "zustand/react/shallow";

// One field: fine
const bears = useBearStore((s) => s.bears);

// Several fields: wrap in useShallow
const { bears, increase } = useBearStore(
  useShallow((s) => ({ bears: s.bears, increase: s.increase })),
);

// Derived arrays: useShallow compares element by element
const names = useBearStore(useShallow((s) => s.list.map((b) => b.name)));`,
      },
    },
    {
      title: "Middleware: persist, devtools and immer",
      body: `Middleware wraps the initializer and enhances \`set\`:

- **\`persist\`** saves state to \`localStorage\` (or any storage) and rehydrates it on load. Use \`partialize\` to persist only some fields and \`version\` + \`migrate\` to evolve the stored shape.
- **\`devtools\`** connects the store to the Redux DevTools extension, so you can time-travel and inspect named actions (\`set(next, undefined, "cart/add")\`).
- **\`immer\`** (from \`zustand/middleware/immer\`, requires the \`immer\` package) lets \`set\` receive a mutating function on a draft.

Order matters: apply \`devtools\` outermost so it sees the final \`set\`: \`create()(devtools(persist(immer(init))))\`.`,
      code: {
        language: "tsx",
        code: `import { create } from "zustand";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

export const useSettings = create<Settings>()(
  devtools(
    persist(
      immer((set) => ({
        theme: "light",
        recent: [] as string[],
        visit: (path: string) => set((draft) => { draft.recent.unshift(path); }),
      })),
      {
        name: "settings",                       // localStorage key
        storage: createJSONStorage(() => localStorage),
        partialize: (s) => ({ theme: s.theme }), // only persist theme
        version: 1,
      },
    ),
  ),
);`,
      },
    },
    {
      title: "The slices pattern",
      body: `Large stores are split into **slice creators**, each a function receiving \`set\`/\`get\` and returning part of the state. They are spread into a single store, so cross-slice actions can still use \`get()\`. Alternatively, use several small independent stores; Zustand does not force a single store as Redux does.`,
      code: {
        language: "tsx",
        code: `import { create, type StateCreator } from "zustand";

type CartSlice = { items: Item[]; addItem: (i: Item) => void };
type UserSlice = { user: User | null; logout: () => void };

const createCartSlice: StateCreator<CartSlice & UserSlice, [], [], CartSlice> = (set) => ({
  items: [],
  addItem: (item) => set((s) => ({ items: [...s.items, item] })),
});

const createUserSlice: StateCreator<CartSlice & UserSlice, [], [], UserSlice> = (set) => ({
  user: null,
  logout: () => set({ user: null, items: [] }), // touches the cart slice too
});

export const useAppStore = create<CartSlice & UserSlice>()((...a) => ({
  ...createCartSlice(...a),
  ...createUserSlice(...a),
}));`,
      },
    },
    {
      title: "Outside React and vanilla stores",
      body: `Because the store is a module-level object, you can use it anywhere: \`useAppStore.getState().logout()\` in an Axios interceptor, \`useAppStore.subscribe(listener)\` to sync with a WebSocket, \`useAppStore.setState({...})\` in tests.

\`createStore\` from \`zustand/vanilla\` creates a store **without** a hook (for non-React code or libraries). Read it in React with \`useStore(store, selector)\`. For per-request or per-component stores (SSR, Next.js), create a vanilla store inside a component and share it via context so each request gets its own state.`,
      code: {
        language: "tsx",
        code: `import { createStore, useStore } from "zustand";

export const timerStore = createStore<{ ticks: number }>()(() => ({ ticks: 0 }));
setInterval(() => timerStore.setState((s) => ({ ticks: s.ticks + 1 })), 1000);

function Ticks() {
  const ticks = useStore(timerStore, (s) => s.ticks);
  return <span>{ticks}</span>;
}`,
      },
    },
  ],

  syntax: {
    body: "Store creation, reading with selectors, updating from components and from outside React.",
    code: {
      language: "tsx",
      code: `import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";

type TodoState = {
  todos: { id: number; text: string; done: boolean }[];
  filter: "all" | "done";
  add: (text: string) => void;
  toggle: (id: number) => void;
};

export const useTodos = create<TodoState>()((set) => ({
  todos: [],
  filter: "all",
  add: (text) => set((s) => ({ todos: [...s.todos, { id: Date.now(), text, done: false }] })),
  toggle: (id) =>
    set((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),
}));

// In a component
const add = useTodos((s) => s.add);
const visible = useTodos(useShallow((s) => s.filter === "all" ? s.todos : s.todos.filter((t) => t.done)));

// Outside React
useTodos.getState().add("Write tests");
const unsubscribe = useTodos.subscribe((state, prev) => console.log(prev.todos.length, "->", state.todos.length));`,
    },
  },

  examples: [
    {
      id: "zustand-counter",
      title: "A counter store used by two components",
      level: "basic",
      language: "tsx",
      code: `const useCounter = create<{ count: number; inc: () => void }>()((set) => ({
  count: 0,
  inc: () => set((s) => ({ count: s.count + 1 })),
}));

function Display() {
  const count = useCounter((s) => s.count);   // re-renders when count changes
  return <p>{count}</p>;
}

function IncrementButton() {
  const inc = useCounter((s) => s.inc);       // inc never changes: never re-renders
  return <button onClick={inc}>+1</button>;
}`,
      explanation: "No provider is needed. `Display` subscribes to `count`, so it re-renders on each click. `IncrementButton` selects only the stable `inc` function, so clicking does **not** re-render it. With a context holding `{ count, inc }`, both would re-render.",
    },
    {
      id: "zustand-vanilla-model",
      title: "How a Zustand store works inside",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A simplified copy of zustand/vanilla's createStore.
function createStore(initializer) {
  let state;
  const listeners = new Set();
  const getState = () => state;
  const setState = (partial, replace) => {
    const next = typeof partial === "function" ? partial(state) : partial;
    if (Object.is(next, state)) return;
    const previous = state;
    state = replace ? next : Object.assign({}, state, next); // shallow merge
    listeners.forEach((listener) => listener(state, previous));
  };
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const api = { getState, setState, subscribe };
  state = initializer(setState, getState, api);
  return api;
}

const store = createStore((set) => ({
  bears: 0,
  fish: 10,
  addBear: () => set((s) => ({ bears: s.bears + 1 })),
}));

const unsubscribe = store.subscribe((s, prev) => console.log("bears", prev.bears, "->", s.bears, "| fish", s.fish));
store.getState().addBear();
store.getState().addBear();
unsubscribe();
store.getState().addBear(); // no listener any more
console.log("final:", store.getState().bears, "addBear kept by merge:", typeof store.getState().addBear);`,
      expectedOutput: `bears 0 -> 1 | fish 10
bears 1 -> 2 | fish 10
final: 3 addBear kept by merge: function`,
      explanation: "`set` merges `{ bears }` into the existing state, so `fish` and the `addBear` action survive. Each successful update notifies listeners with the new and previous state. The real Zustand adds `getInitialState` and TypeScript types, but the core is this small: a closure, a merge and a `Set` of listeners.",
    },
    {
      id: "zustand-selector-equality",
      title: "Why new references from selectors are a problem",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const state = { a: 1, b: 2, list: [1, 2, 3] };

// What React compares between two reads of the same unchanged state:
const pick = (s) => ({ a: s.a, b: s.b });
console.log("object selector stable?", Object.is(pick(state), pick(state)));

const field = (s) => s.a;
console.log("field selector stable?", Object.is(field(state), field(state)));

// A minimal useShallow: reuse the previous result if shallowly equal.
function shallow(x, y) {
  if (Object.is(x, y)) return true;
  if (typeof x !== "object" || typeof y !== "object" || !x || !y) return false;
  const kx = Object.keys(x);
  return kx.length === Object.keys(y).length && kx.every((k) => Object.is(x[k], y[k]));
}
function makeShallowSelector(selector) {
  let prev;
  return (s) => {
    const next = selector(s);
    return shallow(prev, next) ? prev : (prev = next);
  };
}

const stablePick = makeShallowSelector(pick);
console.log("useShallow-style stable?", Object.is(stablePick(state), stablePick(state)));`,
      expectedOutput: `object selector stable? false
field selector stable? true
useShallow-style stable? true`,
      explanation: "`useSyncExternalStore` requires `getSnapshot` to return the same value when nothing changed. An object-building selector returns a new object every call, so React thinks the store changed on every check; Zustand 5 surfaces this as an infinite update loop. `useShallow` memoises the last result and returns it again when every key is `Object.is`-equal, restoring a stable snapshot.",
    },
    {
      id: "zustand-cart-real-world",
      title: "Real-world: a persisted cart with derived totals",
      level: "real-world",
      language: "tsx",
      code: `type CartItem = { id: string; price: number; qty: number };
type CartState = {
  items: Record<string, CartItem>;
  add: (item: Omit<CartItem, "qty">) => void;
  remove: (id: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  devtools(
    persist(
      (set) => ({
        items: {},
        add: (item) =>
          set((s) => {
            const existing = s.items[item.id];
            return { items: { ...s.items, [item.id]: { ...item, qty: (existing?.qty ?? 0) + 1 } } };
          }, undefined, "cart/add"),
        remove: (id) =>
          set((s) => {
            const { [id]: _removed, ...rest } = s.items;
            return { items: rest };
          }, undefined, "cart/remove"),
        clear: () => set({ items: {} }, undefined, "cart/clear"),
      }),
      { name: "cart", version: 1 },
    ),
  ),
);

// Selectors live next to the store and return primitives
export const selectCartCount = (s: CartState) =>
  Object.values(s.items).reduce((n, i) => n + i.qty, 0);
export const selectCartTotal = (s: CartState) =>
  Object.values(s.items).reduce((sum, i) => sum + i.price * i.qty, 0);

// Header badge re-renders only when the count changes
function CartBadge() {
  const count = useCart(selectCartCount);
  return <span aria-label="Items in cart">{count}</span>;
}

// After a successful checkout (outside React, e.g. in a mutation callback)
useCart.getState().clear();`,
      explanation: "Items are stored by id (normalised), so updates are O(1). Derived values are computed by selectors returning **numbers**, which are stable under `Object.is`, so no `useShallow` is needed. `persist` survives reloads, `devtools` shows named actions (the third `set` argument), and `getState()` clears the cart from non-component code.",
    },
  ],

  internals: `### Subscription mechanics

Zustand's React binding is essentially:

\`\`\`ts
function useStore(api, selector) {
  const slice = React.useSyncExternalStore(
    api.subscribe,
    () => selector(api.getState()),
    () => selector(api.getInitialState()),  // server snapshot
  );
  return slice;
}
\`\`\`

\`useSyncExternalStore\` subscribes once per component. When \`set\` notifies listeners, React calls \`getSnapshot\` and compares the result with the last rendered value using \`Object.is\`. Only components whose selected value changed are scheduled to re-render. Because external store updates are read synchronously, they are **tearing-free** in concurrent rendering: every component in one render sees the same store snapshot. (Store updates cannot be marked as non-blocking transitions the way \`useState\` updates can.)

### Version history

- **v4** used \`use-sync-external-store/shim/with-selector\`, which accepted an \`equalityFn\` argument (\`useStore(selector, shallow)\`).
- **v5** uses React's built-in \`useSyncExternalStore\` directly. The equality-function argument was removed from \`create\`'s hook; use \`useShallow\` or \`createWithEqualityFn\` from \`zustand/traditional\`.

### Middleware

A middleware is a function \`(initializer) => (set, get, api) => state\` that wraps \`set\` (and sometimes \`api\`). \`persist\` wraps \`set\` to write to storage after each update and rehydrates asynchronously at startup (\`api.persist.hasHydrated()\`, \`onRehydrateStorage\`). \`immer\` wraps \`set\` so a function argument is passed to \`produce(state, fn)\`.`,

  mistakes: [
    {
      title: "Selecting the whole store",
      explanation: "`const store = useStore()` with no selector subscribes to everything, so the component re-renders on every change anywhere in the store, the same problem as a big context.",
      wrong: { language: "tsx", code: `const { count } = useCounter(); // re-renders on ANY store change` },
      right: { language: "tsx", code: `const count = useCounter((s) => s.count); // re-renders only when count changes` },
    },
    {
      title: "Returning new objects or arrays from a selector without useShallow",
      explanation: "In Zustand 5 this triggers \"Maximum update depth exceeded\" because the snapshot is never stable. Select primitives separately or wrap in `useShallow`.",
      wrong: { language: "tsx", code: `const { a, b } = useStore((s) => ({ a: s.a, b: s.b }));\nconst done = useStore((s) => s.todos.filter((t) => t.done));` },
      right: { language: "tsx", code: `const { a, b } = useStore(useShallow((s) => ({ a: s.a, b: s.b })));\nconst done = useStore(useShallow((s) => s.todos.filter((t) => t.done)));` },
    },
    {
      title: "Mutating state instead of returning a new value",
      explanation: "Without the `immer` middleware, `set((s) => { s.items.push(x); return s; })` returns the same reference; `Object.is` sees no change, so no listener fires and the UI does not update.",
      wrong: { language: "tsx", code: `add: (item) => set((s) => { s.items.push(item); return s; })` },
      right: { language: "tsx", code: `add: (item) => set((s) => ({ items: [...s.items, item] }))` },
    },
    {
      title: "Expecting deep merge",
      explanation: "`set` merges only **one level** deep. `set({ user: { name } })` replaces the entire `user` object, dropping other user fields. Spread nested objects yourself or use the `immer` middleware.",
    },
  ],

  bestPractices: [
    "Select the smallest value you need; prefer several primitive selectors over one object selector.",
    "Export reusable selectors (`selectCartTotal`) next to the store so components share derivations.",
    "Keep server data in TanStack Query; keep client/UI state in Zustand.",
    "Name actions in `devtools` (third `set` argument) and persist only what must survive reloads with `partialize`.",
    "For SSR or per-request state, create a vanilla store per request and provide it through context instead of a module-level singleton.",
    "Reset stores between tests with `useStore.setState(useStore.getInitialState(), true)`.",
  ],

  interview: [
    {
      question: "How does Zustand avoid unnecessary re-renders compared with Context?",
      answer: "Each component subscribes through `useSyncExternalStore` with a selector. After an update, React compares the newly selected value with the previous one using `Object.is` and re-renders only components whose slice changed. Context re-renders every consumer when the provider value changes.",
      level: "intermediate",
    },
    {
      question: "Why can a selector like `(s) => ({ a: s.a })` cause an infinite loop in Zustand 5?",
      answer: "`useSyncExternalStore` requires the snapshot to be referentially stable when nothing changed. A new object each call looks like a change every time, so React re-renders repeatedly. `useShallow` returns the cached object when the new one is shallowly equal.",
      level: "advanced",
    },
    {
      question: "How do you use a Zustand store outside React?",
      answer: "The hook returned by `create` exposes `getState`, `setState` and `subscribe`. You can call actions via `useStore.getState().action()`, subscribe to changes for side effects, or create a hook-less store with `createStore` from `zustand/vanilla` and read it in React with `useStore(store, selector)`.",
      level: "intermediate",
    },
    {
      question: "Zustand or Redux Toolkit for a new project?",
      answer: "Zustand for small to medium client state with minimal boilerplate and flexible multiple stores. Redux Toolkit when you want enforced conventions for large teams, serialisable actions with time-travel debugging, a rich middleware ecosystem and RTK Query. Both are fine; server state usually belongs in a query library either way.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mini-zustand",
      title: "Build a Zustand-style vanilla store",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createStore(initializer)\` returning \`{ getState, setState, subscribe }\`:

- \`initializer(set, get)\` returns the initial state (which may contain actions).
- \`setState(partial, replace)\`: \`partial\` is an object or a function of the current state. **Shallow-merge** the result into the state, unless \`replace\` is \`true\`. If the result is \`Object.is\`-equal to the current state, do nothing.
- After a change, call every listener with \`(state, previousState)\`.
- \`subscribe(listener)\` returns an unsubscribe function.`,
      requirements: ["Shallow merge by default, replace when asked", "Skip notifications when the state reference is unchanged", "Unsubscribe works"],
      starter: `function createStore(initializer) {
  let state;
  const getState = () => state;
  const setState = (partial) => {
    state = partial;
  };
  const subscribe = (listener) => () => {};
  state = initializer(setState, getState);
  return { getState, setState, subscribe };
}
`,
      hints: [
        "Resolve the partial first: `typeof partial === \"function\" ? partial(state) : partial`.",
        "Merge with `Object.assign({}, state, next)` unless `replace` is true; remember the previous state before assigning.",
        "Store listeners in a `Set`; `subscribe` returns `() => listeners.delete(listener)`.",
      ],
      tests: [
        {
          description: "actions update via set and merge keeps other keys",
          call: `(() => { const s = createStore((set) => ({ n: 0, label: "x", inc: () => set((st) => ({ n: st.n + 1 })) })); s.getState().inc(); s.getState().inc(); return [s.getState().n, s.getState().label]; })()`,
          expected: [2, "x"],
        },
        {
          description: "listeners receive new and previous values",
          call: `(() => { const s = createStore(() => ({ n: 1 })); const log = []; s.subscribe((st, prev) => log.push(prev.n + "->" + st.n)); s.setState({ n: 5 }); return log; })()`,
          expected: ["1->5"],
        },
        {
          description: "returning the same state does not notify",
          call: `(() => { const s = createStore(() => ({ n: 1 })); let calls = 0; s.subscribe(() => calls++); s.setState((st) => st); return calls; })()`,
          expected: 0,
        },
        {
          description: "replace drops other keys",
          call: `(() => { const s = createStore(() => ({ a: 1, b: 2 })); s.setState({ a: 9 }, true); return s.getState(); })()`,
          expected: { a: 9 },
        },
        {
          description: "unsubscribe stops notifications",
          call: `(() => { const s = createStore(() => ({ n: 0 })); let calls = 0; const off = s.subscribe(() => calls++); s.setState({ n: 1 }); off(); s.setState({ n: 2 }); return calls; })()`,
          expected: 1,
          hidden: true,
        },
      ],
      solution: `function createStore(initializer) {
  let state;
  const listeners = new Set();
  const getState = () => state;
  const setState = (partial, replace) => {
    const next = typeof partial === "function" ? partial(state) : partial;
    if (Object.is(next, state)) return;
    const previous = state;
    state = replace ? next : Object.assign({}, state, next);
    listeners.forEach((listener) => listener(state, previous));
  };
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  state = initializer(setState, getState);
  return { getState, setState, subscribe };
}`,
      explanation: "This is the essence of `zustand/vanilla`. The merge is why actions (functions in state) survive updates. Always creating a new state object on change is what lets `Object.is` comparisons in selectors and `useSyncExternalStore` detect updates cheaply.",
    },
    {
      kind: "code",
      id: "selector-subscribe",
      title: "Subscribe to a slice with an equality function",
      difficulty: "hard",
      language: "javascript",
      prompt: `React components only care about their selected slice. Write \`subscribeWithSelector(store, selector, listener, equalityFn = Object.is)\`. \`store\` has \`getState()\` and \`subscribe(fn)\` (the listener receives \`(state, prev)\`). Call \`listener(nextSlice, prevSlice)\` **only** when \`equalityFn(prevSlice, nextSlice)\` is false. Return the unsubscribe function from \`store.subscribe\`.

Also write \`shallow(a, b)\`: true if \`Object.is(a, b)\`, or if both are non-null objects (including arrays) with the same keys and \`Object.is\`-equal values.`,
      requirements: ["Track the last selected slice", "Notify only on slice changes", "`shallow` handles objects and arrays"],
      starter: `function shallow(a, b) {
  return Object.is(a, b);
}

function subscribeWithSelector(store, selector, listener, equalityFn = Object.is) {
  return store.subscribe((state, prev) => listener(selector(state), selector(prev)));
}
`,
      hints: [
        "Keep `let current = selector(store.getState())` outside the store listener.",
        "Inside, compute `next = selector(state)`; if `!equalityFn(current, next)`, save `prev = current`, update `current = next` and call `listener(next, prev)`.",
        "For `shallow`, compare `Object.keys` lengths, then check every key with `Object.is`.",
      ],
      tests: [
        {
          description: "ignores changes to other keys",
          call: `(() => { let st = { a: 1, b: 1 }; const ls = new Set(); const store = { getState: () => st, subscribe: (f) => { ls.add(f); return () => ls.delete(f); } }; const set = (p) => { const prev = st; st = { ...st, ...p }; ls.forEach((f) => f(st, prev)); }; const log = []; subscribeWithSelector(store, (s) => s.a, (n, p) => log.push(p + "->" + n)); set({ b: 2 }); set({ a: 5 }); set({ b: 3 }); return log; })()`,
          expected: ["1->5"],
        },
        {
          description: "shallow equality avoids notifications for equal arrays",
          call: `(() => { let st = { items: [1, 2], n: 0 }; const ls = new Set(); const store = { getState: () => st, subscribe: (f) => { ls.add(f); return () => ls.delete(f); } }; const set = (p) => { const prev = st; st = { ...st, ...p }; ls.forEach((f) => f(st, prev)); }; let calls = 0; subscribeWithSelector(store, (s) => s.items.map((x) => x * 2), () => calls++, shallow); set({ n: 1 }); set({ n: 2 }); set({ items: [1, 3] }); return calls; })()`,
          expected: 1,
        },
        { description: "shallow on objects", call: "[shallow({ a: 1, b: 'x' }, { a: 1, b: 'x' }), shallow({ a: 1 }, { a: 2 }), shallow({ a: 1 }, { a: 1, b: 2 })]", expected: [true, false, false] },
        { description: "shallow on arrays and null", call: "[shallow([1, 2], [1, 2]), shallow([1], [1, 2]), shallow(null, {}), shallow(NaN, NaN)]", expected: [true, false, false, true], hidden: true },
      ],
      solution: `function shallow(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  return keysA.every((key) => Object.prototype.hasOwnProperty.call(b, key) && Object.is(a[key], b[key]));
}

function subscribeWithSelector(store, selector, listener, equalityFn = Object.is) {
  let current = selector(store.getState());
  return store.subscribe((state) => {
    const next = selector(state);
    if (equalityFn(current, next)) return;
    const previous = current;
    current = next;
    listener(next, previous);
  });
}`,
      explanation: "This is what `subscribeWithSelector` middleware and the React binding do: remember the last selected value and compare. With `Object.is`, a selector that maps an array produces a new array every time and would fire on every update; `shallow` compares element by element and only fires when contents actually change, which is exactly the job of `useShallow`.",
    },
  ],

  quiz: [
    {
      id: "q-zustand-merge",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Given `create(() => ({ a: 1, b: { x: 1, y: 2 } }))`, what is the state after `useStore.setState({ b: { x: 5 } })`?",
      options: ["{ a: 1, b: { x: 5, y: 2 } }", "{ a: 1, b: { x: 5 } }", "{ b: { x: 5 } }", "It throws"],
      answer: 1,
      optionNotes: ["Merging is only one level deep.", null, "Top-level keys are merged unless `replace` is true.", "Partial updates are allowed."],
      explanation: "`set`/`setState` shallowly merges top-level keys, so `a` is kept, but `b` is replaced entirely.",
    },
    {
      id: "q-zustand-rerender",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A component that calls `useStore((s) => s.increment)` re-renders whenever `count` changes.",
      answer: false,
      explanation: "The selected value is the `increment` function, whose reference never changes, so `Object.is` reports no change and the component does not re-render.",
    },
    {
      id: "q-zustand-loop",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "After upgrading to Zustand 5, this component throws \"Maximum update depth exceeded\". What is the fix?",
      code: { language: "tsx", code: `const { name, email } = useUser((s) => ({ name: s.name, email: s.email }));` },
      options: [
        "Wrap the selector in `useShallow`",
        "Add a Provider around the app",
        "Use `useEffect` to read the store",
        "Call `set` with `replace = true`",
      ],
      answer: 0,
      explanation: "The selector returns a new object each call, so the snapshot is never stable. `useShallow` keeps the previous object when its keys are equal. Alternatively, select `name` and `email` with two separate selectors.",
    },
    {
      id: "q-zustand-persist",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `persist` option limits which fields are written to storage?",
      options: ["`partialize`", "`select`", "`whitelist`", "`merge`"],
      answer: 0,
      explanation: "`partialize: (state) => ({ theme: state.theme })` persists only the returned subset. `merge` controls how stored state is combined during rehydration.",
    },
    {
      id: "q-zustand-outside",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the call to run the `logout` action from an Axios interceptor: `useAuthStore.____().logout()`",
      accepted: ["getState"],
      explanation: "`getState()` returns the current state, including actions, without subscribing or needing a component.",
    },
  ],

  recap: [
    "`create` returns a hook; stores are closures with state, `set`/`get` and a listener set. No provider.",
    "`set` shallow-merges one level deep; return new references, never mutate (unless using `immer`).",
    "Selectors + `useSyncExternalStore` re-render only components whose selected value changed (`Object.is`).",
    "Selectors returning new objects/arrays need `useShallow` (Zustand 5 would loop otherwise).",
    "`persist`, `devtools` and `immer` middleware; slices for large stores; `getState`/`subscribe` outside React.",
  ],

  flashcards: [
    { id: "fc-zustand-create", kind: "syntax", front: "Typed Zustand store creation?", back: "`create<State>()((set, get) => ({ ...state, ...actions }))`" },
    { id: "fc-zustand-merge", kind: "concept", front: "How does Zustand's `set` combine state?", back: "Shallow merge of top-level keys; pass `true` as the second argument to replace." },
    { id: "fc-zustand-shallow", kind: "mistake", front: "Why wrap `(s) => ({ a: s.a, b: s.b })` in `useShallow`?", back: "It returns a new object each call; without shallow comparison the snapshot is unstable (loops in v5)." },
    { id: "fc-zustand-uses", kind: "interview", front: "Which React API powers Zustand 5's hook?", back: "`useSyncExternalStore`, with the selector applied in `getSnapshot`." },
    { id: "fc-zustand-vanilla", kind: "definition", front: "What is a vanilla Zustand store?", back: "A store from `createStore` (no hook), read in React with `useStore(store, selector)`." },
  ],

  references: [
    { label: "Zustand documentation", url: "https://zustand.docs.pmnd.rs/" },
    { label: "Zustand: Migrating to v5", url: "https://zustand.docs.pmnd.rs/migrations/migrating-to-v5" },
    { label: "react.dev: useSyncExternalStore", url: "https://react.dev/reference/react/useSyncExternalStore" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Redux Toolkit                                                      */
/* -------------------------------------------------------------------------- */

const reduxToolkit: Lesson = {
  slug: "redux-toolkit",
  title: "Redux Toolkit: Slices, Thunks, Entities and RTK Query",
  level: "advanced",
  minutes: 50,
  summary: "Use Redux Toolkit 2 the modern way: configureStore, createSlice with Immer, createAsyncThunk, createEntityAdapter, memoised selectors, typed hooks with .withTypes(), and RTK Query for server data.",
  objectives: [
    "Explain Redux's one-way data flow: store, actions, reducers, selectors",
    "Write slices with createSlice and \"mutating\" Immer reducers",
    "Handle async work with createAsyncThunk and normalise data with createEntityAdapter",
    "Memoise derived data with createSelector and type hooks with `.withTypes()`",
    "Decide between Redux Toolkit, Zustand, Context and RTK Query/TanStack Query",
  ],
  keyConcepts: ["Single store", "Action", "Reducer", "Dispatch", "createSlice", "Immer", "createAsyncThunk", "createEntityAdapter", "createSelector", "RTK Query", "Typed hooks"],

  what: `**Redux** is a predictable state container: the whole client state lives in **one store**, changes happen only by **dispatching actions** (plain objects describing *what happened*), and **reducers** (pure functions \`(state, action) => newState\`) compute the next state.

**Redux Toolkit (RTK)** is the official, recommended way to write Redux. It removes the old boilerplate (action type constants, action creators, switch statements, hand-written immutable updates, manual store setup) with APIs such as \`configureStore\`, \`createSlice\` and \`createAsyncThunk\`, and includes **RTK Query** for data fetching and caching. This lesson targets **RTK 2** and **React-Redux 9**.`,

  why: `Redux shines when many parts of a large app read and update the same state and you need to know **exactly why** it changed:

- Every change is a serialisable action you can **log, replay and time-travel** in Redux DevTools.
- Reducers are pure, so they are trivial to unit-test.
- A single, strict data flow scales well across large teams: there is one way to do things.
- Middleware (thunks, listeners, RTK Query, analytics) can observe every action.

The classic complaint about Redux was boilerplate. RTK exists specifically to fix that: a slice with Immer is often shorter than the equivalent \`useReducer\` code.`,

  how: `1. **\`configureStore\`** creates the store, combines slice reducers, adds the thunk middleware, and in development adds checks for accidental mutation and non-serialisable values, plus DevTools integration.
2. **\`createSlice\`** takes a \`name\`, \`initialState\` and \`reducers\` object. It generates an **action creator** per reducer (\`todoAdded(payload)\` → \`{ type: "todos/todoAdded", payload }\`) and a single slice reducer. Reducers are wrapped in **Immer's \`produce\`**, so you can write \`state.items.push(x)\`; Immer records the mutations on a draft proxy and returns a new immutable state with structural sharing.
3. Components **dispatch** actions via \`useDispatch\` and **read** state via \`useSelector(selector)\`, which re-renders only when the selected value changes (\`===\` by default).
4. Async logic lives in **thunks** (functions dispatched instead of objects) or RTK Query endpoints, which dispatch pending/fulfilled/rejected actions.`,

  subtopics: [
    {
      title: "configureStore and typed hooks with .withTypes()",
      body: `Infer \`RootState\` and \`AppDispatch\` from the store instead of writing them by hand. React-Redux 9.1+ adds \`.withTypes()\` to create pre-typed hooks once, so components don't repeat type annotations.`,
      code: {
        language: "tsx",
        code: `// store.ts
import { configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import todosReducer from "./features/todos/todosSlice";

export const store = configureStore({
  reducer: { todos: todosReducer },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

// main.tsx
<Provider store={store}><App /></Provider>`,
      },
    },
    {
      title: "createSlice and Immer",
      body: `Inside a slice reducer you may either **mutate the draft** or **return a new value**, but not both. Immer only allows "mutation" inside \`createSlice\`/\`createReducer\`; anywhere else, state must be treated as immutable (RTK freezes it in development to catch mistakes).

RTK 2 also lets a slice declare \`selectors\` that receive the slice state, and exposes them as \`slice.selectors\`.`,
      code: {
        language: "tsx",
        code: `import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type Todo = { id: string; text: string; done: boolean };

const todosSlice = createSlice({
  name: "todos",
  initialState: { items: [] as Todo[], filter: "all" as "all" | "done" },
  reducers: {
    todoAdded(state, action: PayloadAction<Todo>) {
      state.items.push(action.payload);              // Immer draft mutation
    },
    todoToggled(state, action: PayloadAction<string>) {
      const todo = state.items.find((t) => t.id === action.payload);
      if (todo) todo.done = !todo.done;
    },
    todosCleared() {
      return { items: [], filter: "all" as const };  // or return a new state
    },
  },
  selectors: {
    selectDoneCount: (slice) => slice.items.filter((t) => t.done).length,
  },
});

export const { todoAdded, todoToggled, todosCleared } = todosSlice.actions;
export const { selectDoneCount } = todosSlice.selectors;
export default todosSlice.reducer;`,
      },
    },
    {
      title: "createAsyncThunk",
      body: `\`createAsyncThunk(type, payloadCreator)\` returns a thunk that dispatches \`type/pending\`, then \`type/fulfilled\` with the resolved value or \`type/rejected\` with the error. Slices respond in \`extraReducers\`.

> [!WARNING]
> RTK 2 **removed the object syntax** for \`extraReducers\` and \`createReducer\`. Use the builder callback: \`extraReducers: (builder) => builder.addCase(...)\`.`,
      code: {
        language: "tsx",
        code: `export const fetchTodos = createAsyncThunk("todos/fetch", async (_: void, { signal }) => {
  const res = await fetch("/api/todos", { signal });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return (await res.json()) as Todo[];
});

// inside createSlice({...})
extraReducers: (builder) => {
  builder
    .addCase(fetchTodos.pending, (state) => { state.status = "loading"; })
    .addCase(fetchTodos.fulfilled, (state, action) => {
      state.status = "idle";
      state.items = action.payload;
    })
    .addCase(fetchTodos.rejected, (state, action) => {
      state.status = "failed";
      state.error = action.error.message ?? null;
    });
},`,
      },
    },
    {
      title: "createEntityAdapter: normalised collections",
      body: `Storing lists as arrays makes lookups and updates O(n) and invites duplicated data. The recommended shape is **normalised**: \`{ ids: string[], entities: Record<id, Entity> }\`. \`createEntityAdapter\` generates that initial state, CRUD reducers (\`addOne\`, \`upsertMany\`, \`updateOne\`, \`removeOne\`, \`setAll\`) and memoised selectors (\`selectAll\`, \`selectById\`, \`selectIds\`).`,
      code: {
        language: "tsx",
        code: `const postsAdapter = createEntityAdapter<Post>({
  sortComparer: (a, b) => b.date.localeCompare(a.date),
});

const postsSlice = createSlice({
  name: "posts",
  initialState: postsAdapter.getInitialState({ status: "idle" }),
  reducers: {
    postAdded: postsAdapter.addOne,
    postUpdated: postsAdapter.updateOne, // payload: { id, changes }
  },
  extraReducers: (b) => b.addCase(fetchPosts.fulfilled, postsAdapter.setAll),
});

export const { selectAll: selectAllPosts, selectById: selectPostById } =
  postsAdapter.getSelectors((state: RootState) => state.posts);`,
      },
    },
    {
      title: "Memoised selectors with createSelector",
      body: `\`useSelector\` runs its selector after **every** dispatched action. If the selector derives a new array (\`filter\`, \`map\`) it returns a new reference each time, so the component re-renders on every action, even unrelated ones (React-Redux warns about this in development).

\`createSelector\` (from Reselect 5, re-exported by RTK) memoises: it recomputes only when its input selectors return different references, and otherwise returns the cached result. RTK 2 uses Reselect 5's \`weakMapMemoize\`, which caches results for many argument combinations instead of only the last one.`,
      code: {
        language: "tsx",
        code: `import { createSelector } from "@reduxjs/toolkit";

const selectTodos = (state: RootState) => state.todos.items;
const selectFilter = (state: RootState) => state.todos.filter;

export const selectVisibleTodos = createSelector(
  [selectTodos, selectFilter],
  (todos, filter) => (filter === "all" ? todos : todos.filter((t) => t.done)),
);`,
      },
    },
    {
      title: "RTK Query and choosing a state tool",
      body: `**RTK Query** is RTK's data-fetching layer (comparable to TanStack Query). You declare endpoints once with \`createApi\`; it generates hooks (\`useGetPostsQuery\`, \`useAddPostMutation\`), caches responses in the Redux store, deduplicates requests, and re-fetches when **tags** are invalidated by mutations.

How to choose:

| Need | Good fit |
|---|---|
| Rarely changing values (theme, locale, auth user) | Context |
| Shared client state, minimal boilerplate | Zustand |
| Large app, many teams, strict conventions, time-travel debugging | Redux Toolkit |
| Server data: caching, refetching, deduplication | RTK Query (if on Redux) or TanStack Query |`,
    },
  ],

  syntax: {
    body: "The complete modern Redux loop: slice → store → typed hooks → component.",
    code: {
      language: "tsx",
      code: `// counterSlice.ts
const counterSlice = createSlice({
  name: "counter",
  initialState: { value: 0 },
  reducers: {
    incremented: (state) => { state.value += 1; },
    addedBy: (state, action: PayloadAction<number>) => { state.value += action.payload; },
  },
});
export const { incremented, addedBy } = counterSlice.actions;
export default counterSlice.reducer;

// Counter.tsx
function Counter() {
  const value = useAppSelector((state) => state.counter.value);
  const dispatch = useAppDispatch();
  return (
    <>
      <span>{value}</span>
      <button onClick={() => dispatch(incremented())}>+1</button>
      <button onClick={() => dispatch(addedBy(5))}>+5</button>
    </>
  );
}`,
    },
  },

  examples: [
    {
      id: "rtk-action-creators",
      title: "What createSlice generates",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simplified: how createSlice builds action creators and one reducer.
function createSlice({ name, initialState, reducers }) {
  const actions = {};
  for (const key of Object.keys(reducers)) {
    const type = name + "/" + key;
    actions[key] = (payload) => ({ type, payload });
    actions[key].type = type;
  }
  function reducer(state = initialState, action) {
    const key = action.type.startsWith(name + "/") ? action.type.slice(name.length + 1) : null;
    const caseReducer = key && reducers[key];
    return caseReducer ? caseReducer(state, action) : state;
  }
  return { name, actions, reducer };
}

const counter = createSlice({
  name: "counter",
  initialState: { value: 0 },
  reducers: {
    incremented: (state) => ({ value: state.value + 1 }),
    addedBy: (state, action) => ({ value: state.value + action.payload }),
  },
});

console.log(counter.actions.addedBy(5));
console.log(counter.actions.incremented.type);

let state = counter.reducer(undefined, { type: "@@INIT" });
state = counter.reducer(state, counter.actions.incremented());
state = counter.reducer(state, counter.actions.addedBy(10));
console.log(state);

const before = state;
console.log("unknown action keeps reference:", counter.reducer(state, { type: "other/thing" }) === before);`,
      expectedOutput: `{ type: 'counter/addedBy', payload: 5 }
counter/incremented
{ value: 11 }
unknown action keeps reference: true`,
      explanation: "Action types are `sliceName/reducerName`. The real `createSlice` also wraps each case reducer in Immer's `produce` (so it can mutate a draft) and adds `.match()` type guards to action creators. Returning the *same* state for unknown actions is essential: `useSelector` and React rely on unchanged references to skip work.",
    },
    {
      id: "rtk-immer-model",
      title: "How Immer turns mutations into immutable updates",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny copy-on-write model of Immer's produce for one level of nesting.
function produce(base, recipe) {
  const copies = new Map();
  const draft = new Proxy(base, {
    get(target, key) {
      const value = (copies.get("root") ?? target)[key];
      if (Array.isArray(value)) {
        if (!copies.has(key)) copies.set(key, [...value]); // copy on first access
        return copies.get(key);
      }
      return value;
    },
    set(target, key, value) {
      if (!copies.has("root")) copies.set("root", { ...target });
      copies.get("root")[key] = value;
      return true;
    },
  });
  recipe(draft);
  const result = { ...(copies.get("root") ?? base) };
  let changed = copies.has("root");
  for (const [key, arr] of copies) {
    if (key === "root") continue;
    if (arr.length !== base[key].length || arr.some((v, i) => v !== base[key][i])) {
      result[key] = arr;
      changed = true;
    }
  }
  return changed ? result : base;
}

const state = { todos: ["write"], tags: ["work"], count: 1 };
const next = produce(state, (draft) => {
  draft.todos.push("test");
  draft.count += 1;
});

console.log(next);
console.log("original untouched:", state.todos.length === 1);
console.log("unchanged branch shared:", next.tags === state.tags);
console.log("no-op returns same object:", produce(state, (d) => d.tags) === state);`,
      expectedOutput: `{ todos: [ 'write', 'test' ], tags: [ 'work' ], count: 2 }
original untouched: true
unchanged branch shared: true
no-op returns same object: true`,
      explanation: "Immer gives you a **draft** proxy. Writes go to copies, never to the original. Afterwards it builds a new object only along changed paths and reuses (**structurally shares**) untouched branches such as `tags`. If nothing changed, the original object is returned. That is why RTK reducers can look mutable while Redux still gets new references for changed data and identical references for unchanged data.",
    },
    {
      id: "rtk-memo-selector",
      title: "Memoised selectors avoid recomputation and re-renders",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Minimal createSelector: memoise on input references (last call only).
function createSelector(inputs, combiner) {
  let lastArgs = null;
  let lastResult;
  let recomputations = 0;
  const selector = (state) => {
    const args = inputs.map((input) => input(state));
    if (lastArgs && args.every((arg, i) => arg === lastArgs[i])) return lastResult;
    recomputations++;
    lastArgs = args;
    lastResult = combiner(...args);
    return lastResult;
  };
  selector.recomputations = () => recomputations;
  return selector;
}

const selectTodos = (s) => s.todos;
const selectDone = createSelector([selectTodos], (todos) => todos.filter((t) => t.done));

let state = { todos: [{ id: 1, done: true }, { id: 2, done: false }], ui: { open: false } };
const first = selectDone(state);

state = { ...state, ui: { open: true } };          // unrelated action
const second = selectDone(state);

state = { ...state, todos: [...state.todos, { id: 3, done: true }] }; // todos changed
const third = selectDone(state);

console.log("same reference after unrelated update:", first === second);
console.log("new result after todos change:", third.length);
console.log("recomputations:", selectDone.recomputations());`,
      expectedOutput: `same reference after unrelated update: true
new result after todos change: 2
recomputations: 2`,
      explanation: "`useSelector` compares results with `===`. Without memoisation, `todos.filter` would return a new array after the unrelated `ui` update and the component would re-render. The memoised selector returns the cached array because `state.todos` kept its reference (thanks to immutable updates with structural sharing).",
    },
    {
      id: "rtk-query-real-world",
      title: "Real-world: RTK Query with cache tags",
      level: "real-world",
      language: "tsx",
      code: `import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const api = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: "/api",
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.token;
      if (token) headers.set("authorization", "Bearer " + token);
      return headers;
    },
  }),
  tagTypes: ["Post"],
  endpoints: (build) => ({
    getPosts: build.query<Post[], void>({
      query: () => "/posts",
      providesTags: (result) =>
        result
          ? [...result.map(({ id }) => ({ type: "Post" as const, id })), { type: "Post", id: "LIST" }]
          : [{ type: "Post", id: "LIST" }],
    }),
    addPost: build.mutation<Post, Partial<Post>>({
      query: (body) => ({ url: "/posts", method: "POST", body }),
      invalidatesTags: [{ type: "Post", id: "LIST" }],
    }),
  }),
});

export const { useGetPostsQuery, useAddPostMutation } = api;

// store.ts
export const store = configureStore({
  reducer: { auth: authReducer, [api.reducerPath]: api.reducer },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

// PostsPage.tsx
function PostsPage() {
  const { data: posts = [], isLoading, isError } = useGetPostsQuery();
  const [addPost, { isLoading: isSaving }] = useAddPostMutation();
  // after addPost() succeeds, "Post/LIST" is invalidated and getPosts refetches
}`,
      explanation: "RTK Query stores server data in the Redux store under `api`, deduplicates identical requests across components, and keeps cache entries while components use them (60 s after the last unsubscribe by default). `providesTags`/`invalidatesTags` declare relationships, so adding a post automatically refetches the list without manual `dispatch(fetchPosts())` calls.",
    },
  ],

  internals: `### Store and subscription flow

\`dispatch(action)\` passes the action through the **middleware chain** (thunk, RTK Query, listener middleware, dev checks), then calls the root reducer, which delegates to each slice reducer. Afterwards the store notifies its subscribers.

React-Redux's \`useSelector\` subscribes through **\`useSyncExternalStore\`** (React-Redux 8+). After each dispatch, it runs every mounted selector and compares the result with the previous one (\`===\` by default, or a custom equality function such as \`shallowEqual\`). Only components whose selected value changed re-render. Nested \`connect\` components use a \`Subscription\` tree so parents are notified before children (top-down updates, avoiding "zombie children").

### Immer

Immer creates a **Proxy** draft lazily per accessed object. Writes are recorded on shallow copies. At the end of \`produce\`, Immer **finalises**: modified nodes become new frozen objects, untouched nodes are reused. Since Immer 10 (used by RTK 2), auto-freezing is enabled in development and production by default.

### Thunks

The thunk middleware checks \`typeof action === "function"\`. If so it calls \`action(dispatch, getState, extra)\` instead of forwarding it to reducers. \`createAsyncThunk\` builds such a function plus three action creators and an \`AbortController\` (\`thunkPromise.abort()\`), and returns a promise with \`.unwrap()\` to get the payload or throw the error.

### Development checks

\`configureStore\` adds the **immutability check** (detects mutations outside reducers between dispatches) and the **serializability check** (warns about Promises, class instances, Dates or functions in actions/state, which break DevTools and persistence). Both are removed in production builds.`,

  mistakes: [
    {
      title: "Mutating and returning in the same Immer reducer",
      explanation: "Immer throws \"An immer producer returned a new value *and* modified its draft\". Either mutate the draft or return a new value. Watch out for arrow functions with implicit returns.",
      wrong: { language: "tsx", code: `todoAdded: (state, action) => state.items.push(action.payload),\n// push returns the new length: mutated AND returned a number` },
      right: { language: "tsx", code: `todoAdded: (state, action) => {\n  state.items.push(action.payload);\n},` },
    },
    {
      title: "Selectors that create new references on every call",
      explanation: "`useSelector((s) => s.todos.filter((t) => t.done))` returns a new array after every dispatch, so the component re-renders on every action in the app. Memoise with `createSelector`.",
      wrong: { language: "tsx", code: `const done = useAppSelector((s) => s.todos.items.filter((t) => t.done));` },
      right: { language: "tsx", code: `const selectDone = createSelector([(s: RootState) => s.todos.items], (items) => items.filter((t) => t.done));\nconst done = useAppSelector(selectDone);` },
    },
    {
      title: "Using the removed object syntax for extraReducers",
      explanation: "RTK 2 removed `extraReducers: { [fetchTodos.fulfilled]: ... }`. Use the builder callback, which is also fully type-safe.",
      wrong: { language: "tsx", code: `extraReducers: {\n  [fetchTodos.fulfilled.type]: (state, action) => { state.items = action.payload; },\n}` },
      right: { language: "tsx", code: `extraReducers: (builder) => {\n  builder.addCase(fetchTodos.fulfilled, (state, action) => { state.items = action.payload; });\n}` },
    },
    {
      title: "Putting everything in Redux",
      explanation: "Form input text, hover state and server caches handled with hand-written thunks bloat the store and cause needless re-renders. Keep ephemeral UI state local (`useState`) and server data in RTK Query or TanStack Query.",
    },
  ],

  bestPractices: [
    "Use Redux Toolkit for all Redux code; never hand-write action types, switch reducers or store setup.",
    "Model actions as events (`todoAdded`, `checkoutSubmitted`), not setters (`setTodos`).",
    "Normalise collections with `createEntityAdapter` and keep state minimal; derive the rest with memoised selectors.",
    "Create typed hooks once with `useDispatch.withTypes<AppDispatch>()` and `useSelector.withTypes<RootState>()`.",
    "Use RTK Query (or TanStack Query) for server state instead of thunks plus loading flags.",
    "Keep state and actions serialisable so DevTools, persistence and time-travel keep working.",
  ],

  interview: [
    {
      question: "Explain Redux's data flow.",
      answer: "UI dispatches an action describing what happened → middleware may intercept it → the root reducer computes the next state purely from (state, action) → the store notifies subscribers → `useSelector` hooks re-run their selectors and components whose selected value changed re-render. State is never mutated in place.",
      level: "intermediate",
    },
    {
      question: "How can createSlice reducers \"mutate\" state if Redux requires immutability?",
      answer: "Case reducers are wrapped in Immer's `produce`. You mutate a Proxy draft; Immer records the changes and produces a new immutable state with structural sharing, reusing unchanged branches. The original state is never modified.",
      level: "intermediate",
    },
    {
      question: "Why use createSelector, and how does it work?",
      answer: "To avoid recomputing expensive derivations and to keep referentially stable results, so `useSelector` doesn't trigger re-renders. It runs input selectors, and if their results are `===` to the cached inputs it returns the cached output; otherwise it calls the result function. Immutable updates guarantee unchanged data keeps its reference.",
      level: "advanced",
    },
    {
      question: "When would you choose Redux Toolkit over Zustand or Context?",
      answer: "When the app is large with many contributors and benefits from enforced conventions, an auditable action log, DevTools time-travel, middleware such as the listener middleware, and integrated RTK Query. Zustand suits lighter client state with less ceremony; Context suits rarely-changing values like theme or locale.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mini-create-slice",
      title: "Implement createSlice with draft-style reducers",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createSlice({ name, initialState, reducers })\` returning \`{ name, actions, reducer }\`.

- For each key in \`reducers\`, \`actions[key](payload)\` returns \`{ type: name + "/" + key, payload }\`.
- \`reducer(state = initialState, action)\`: if the action belongs to this slice, call the case reducer with a **deep copy** of the state (the "draft") and the action. If the case reducer returns something other than \`undefined\`, that is the new state; otherwise the (mutated) draft is the new state.
- For unknown actions, return the **same** state reference.`,
      requirements: ["Action types are `name/key`", "Support both mutating and returning case reducers", "Never modify the original state", "Unknown actions return the same reference"],
      starter: `function createSlice({ name, initialState, reducers }) {
  const actions = {};
  for (const key of Object.keys(reducers)) {
    actions[key] = (payload) => ({ type: key, payload });
  }
  function reducer(state = initialState, action) {
    const caseReducer = reducers[action.type];
    if (caseReducer) caseReducer(state, action);
    return state;
  }
  return { name, actions, reducer };
}
`,
      hints: [
        "Prefix action types: `name + \"/\" + key`, and look up the case reducer by stripping that prefix.",
        "Create the draft with `structuredClone(state)` or `JSON.parse(JSON.stringify(state))`.",
        "`const result = caseReducer(draft, action); return result === undefined ? draft : result;`",
      ],
      tests: [
        {
          description: "action creators use name/key",
          call: `createSlice({ name: "todos", initialState: [], reducers: { added: () => {} } }).actions.added("x")`,
          expected: { type: "todos/added", payload: "x" },
        },
        {
          description: "mutating reducer produces new state without touching the original",
          call: `(() => { const s = createSlice({ name: "todos", initialState: { items: [] }, reducers: { added: (st, a) => { st.items.push(a.payload); } } }); const s0 = s.reducer(undefined, { type: "@@INIT" }); const s1 = s.reducer(s0, s.actions.added("a")); return [s0.items.length, s1.items]; })()`,
          expected: [0, ["a"]],
        },
        {
          description: "returning reducer replaces state",
          call: `(() => { const s = createSlice({ name: "c", initialState: { v: 1 }, reducers: { reset: () => ({ v: 0 }) } }); return s.reducer({ v: 9 }, s.actions.reset()); })()`,
          expected: { v: 0 },
        },
        {
          description: "unknown actions return the same reference",
          call: `(() => { const s = createSlice({ name: "c", initialState: { v: 1 }, reducers: { inc: (st) => { st.v++; } } }); const st = { v: 5 }; return [s.reducer(st, { type: "other/inc" }) === st, s.reducer(st, { type: "inc" }) === st]; })()`,
          expected: [true, true],
          hidden: true,
        },
      ],
      solution: `function createSlice({ name, initialState, reducers }) {
  const prefix = name + "/";
  const actions = {};
  for (const key of Object.keys(reducers)) {
    const type = prefix + key;
    actions[key] = (payload) => ({ type, payload });
    actions[key].type = type;
  }

  function reducer(state = initialState, action) {
    if (!action.type.startsWith(prefix)) return state;
    const caseReducer = reducers[action.type.slice(prefix.length)];
    if (!caseReducer) return state;
    const draft = JSON.parse(JSON.stringify(state));
    const result = caseReducer(draft, action);
    return result === undefined ? draft : result;
  }

  return { name, actions, reducer };
}`,
      explanation: "Namespacing types with the slice name lets many slices share one store without collisions; an unprefixed `\"inc\"` must not match. Deep-copying is a simple stand-in for Immer: the case reducer can mutate freely without touching the original. Real Immer is smarter: it copies only the paths you touch and returns the original reference when nothing changed.",
    },
    {
      kind: "code",
      id: "entity-adapter",
      title: "Normalised state with an entity adapter",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement a minimal \`createEntityAdapter()\` returning an object with these **pure** functions (never mutate their input; always return new objects when something changes):

- \`getInitialState()\` → \`{ ids: [], entities: {} }\`
- \`addOne(state, entity)\`: add by \`entity.id\`; if the id already exists, return \`state\` unchanged (same reference).
- \`updateOne(state, { id, changes })\`: shallow-merge \`changes\` into the entity; return \`state\` unchanged if the id does not exist.
- \`removeOne(state, id)\`: remove the id and entity; return \`state\` unchanged if missing.
- \`selectAll(state)\` → entities in \`ids\` order.`,
      requirements: ["State shape `{ ids, entities }`", "Pure functions with same-reference no-ops", "`selectAll` preserves insertion order"],
      starter: `function createEntityAdapter() {
  return {
    getInitialState: () => ({ ids: [], entities: {} }),
    addOne(state, entity) {
      state.ids.push(entity.id);
      state.entities[entity.id] = entity;
      return state;
    },
    updateOne(state, update) {
      return state;
    },
    removeOne(state, id) {
      return state;
    },
    selectAll(state) {
      return Object.values(state.entities);
    },
  };
}
`,
      hints: [
        "Check existence with `id in state.entities` (or `Object.hasOwn`).",
        "Build new objects: `{ ids: [...state.ids, id], entities: { ...state.entities, [id]: entity } }`.",
        "For removal: `const { [id]: _, ...rest } = state.entities` and `state.ids.filter((x) => x !== id)`.",
      ],
      tests: [
        {
          description: "adds in order without mutating",
          call: `(() => { const a = createEntityAdapter(); const s0 = a.getInitialState(); const s1 = a.addOne(s0, { id: "p1", title: "A" }); const s2 = a.addOne(s1, { id: "p2", title: "B" }); return [s0.ids.length, a.selectAll(s2).map((p) => p.title)]; })()`,
          expected: [0, ["A", "B"]],
        },
        {
          description: "duplicate add is a same-reference no-op",
          call: `(() => { const a = createEntityAdapter(); const s1 = a.addOne(a.getInitialState(), { id: 1, n: 1 }); return a.addOne(s1, { id: 1, n: 2 }) === s1; })()`,
          expected: true,
        },
        {
          description: "updateOne merges changes immutably",
          call: `(() => { const a = createEntityAdapter(); const s1 = a.addOne(a.getInitialState(), { id: 1, title: "x", done: false }); const s2 = a.updateOne(s1, { id: 1, changes: { done: true } }); return [s1.entities[1].done, s2.entities[1]]; })()`,
          expected: [false, { id: 1, title: "x", done: true }],
        },
        {
          description: "removeOne removes id and entity",
          call: `(() => { const a = createEntityAdapter(); let s = a.getInitialState(); s = a.addOne(s, { id: "a" }); s = a.addOne(s, { id: "b" }); const r = a.removeOne(s, "a"); return [r.ids, Object.keys(r.entities), s.ids.length]; })()`,
          expected: [["b"], ["b"], 2],
        },
        {
          description: "missing ids are same-reference no-ops",
          call: `(() => { const a = createEntityAdapter(); const s = a.addOne(a.getInitialState(), { id: 1 }); return [a.updateOne(s, { id: 2, changes: {} }) === s, a.removeOne(s, 9) === s]; })()`,
          expected: [true, true],
          hidden: true,
        },
      ],
      solution: `function createEntityAdapter() {
  const has = (state, id) => Object.prototype.hasOwnProperty.call(state.entities, id);
  return {
    getInitialState: () => ({ ids: [], entities: {} }),
    addOne(state, entity) {
      if (has(state, entity.id)) return state;
      return {
        ...state,
        ids: [...state.ids, entity.id],
        entities: { ...state.entities, [entity.id]: entity },
      };
    },
    updateOne(state, { id, changes }) {
      if (!has(state, id)) return state;
      return {
        ...state,
        entities: { ...state.entities, [id]: { ...state.entities[id], ...changes } },
      };
    },
    removeOne(state, id) {
      if (!has(state, id)) return state;
      const { [id]: _removed, ...rest } = state.entities;
      return { ...state, ids: state.ids.filter((x) => x !== id), entities: rest };
    },
    selectAll(state) {
      return state.ids.map((id) => state.entities[id]);
    },
  };
}`,
      explanation: "The `{ ids, entities }` shape gives O(1) lookup by id and a separate ordered id list. Returning the same reference for no-ops is what lets memoised selectors and `useSelector` skip work. RTK's real adapter does the same through Immer, adds `upsert`/`setAll`/many variants, an optional `sortComparer` and memoised selectors.",
    },
  ],

  quiz: [
    {
      id: "q-rtk-action-type",
      format: "text",
      category: "output",
      difficulty: "easy",
      prompt: "A slice named `cart` has a reducer `itemAdded`. What is the `type` of `itemAdded(1)`?",
      accepted: ["cart/itemAdded", "'cart/itemAdded'", "\"cart/itemAdded\""],
      explanation: "`createSlice` generates action types as `sliceName/reducerName`.",
    },
    {
      id: "q-rtk-immer-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This reducer throws an Immer error. Why?",
      code: { language: "tsx", code: `reducers: {\n  added: (state, action) => state.items.push(action.payload),\n}` },
      options: [
        "`push` is not allowed in Immer",
        "The arrow function both mutates the draft and returns a value (the new length)",
        "`state.items` is frozen",
        "Payloads must be objects",
      ],
      answer: 1,
      explanation: "Immer forbids returning a new value *and* modifying the draft. Use a block body: `(state, action) => { state.items.push(action.payload); }`.",
    },
    {
      id: "q-rtk-selector",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A `TodoList` using `useSelector((s) => s.todos.filter(t => !t.done))` re-renders every time the user types in an unrelated search box backed by Redux. What is the best fix?",
      options: [
        "Wrap `TodoList` in `memo`",
        "Use a memoised selector created with `createSelector`",
        "Move todos to Context",
        "Use `useEffect` to filter todos",
      ],
      answer: 1,
      optionNotes: ["`memo` checks props; the re-render comes from the selector subscription.", null, "Context would re-render all consumers too.", "That adds an extra render and state duplication."],
      explanation: "`filter` returns a new array after every dispatch; `useSelector` compares with `===` and re-renders. `createSelector` returns the cached array while `state.todos` is unchanged.",
    },
    {
      id: "q-rtk-extrareducers",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In Redux Toolkit 2, `extraReducers` can still be written as an object keyed by action type.",
      answer: false,
      explanation: "RTK 2 removed the object notation for `extraReducers` and `createReducer`. Use the builder callback.",
    },
    {
      id: "q-rtk-thunk-actions",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which actions can `createAsyncThunk(\"posts/fetch\", ...)` dispatch? (Select all that apply)",
      options: ["posts/fetch/pending", "posts/fetch/fulfilled", "posts/fetch/rejected", "posts/fetch/settled"],
      answers: [0, 1, 2],
      explanation: "Thunks created by `createAsyncThunk` dispatch `pending` first, then either `fulfilled` or `rejected`. There is no `settled` action (though `isAnyOf`/`isPending` matchers exist).",
    },
    {
      id: "q-rtk-choose",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your Redux app re-implements loading flags, caching and refetching for 40 API endpoints with thunks. What should you adopt?",
      options: ["createEntityAdapter", "RTK Query", "More slices", "Redux Saga"],
      answer: 1,
      explanation: "RTK Query generates hooks, caching, deduplication and tag-based invalidation for server data, replacing hand-written thunks and loading flags.",
    },
  ],

  recap: [
    "Redux: one store, actions describe events, pure reducers compute the next state, selectors read it.",
    "RTK's `configureStore` adds thunks, dev checks and DevTools; `createSlice` generates action creators and reducers.",
    "Slice reducers use Immer: mutate the draft *or* return a new value, never both.",
    "`createAsyncThunk` dispatches pending/fulfilled/rejected; RTK 2 requires the builder syntax in `extraReducers`.",
    "Normalise with `createEntityAdapter`; memoise derived data with `createSelector`; type hooks with `.withTypes()`.",
    "Use RTK Query (or TanStack Query) for server data; choose Redux for large apps needing strict conventions.",
  ],

  flashcards: [
    { id: "fc-rtk-slice", kind: "definition", front: "What does `createSlice` generate?", back: "Action creators (`name/key` types), a slice reducer wrapped with Immer, and optional slice selectors." },
    { id: "fc-rtk-immer", kind: "concept", front: "How does Immer keep reducers immutable?", back: "Mutations go to a Proxy draft; `produce` builds new objects along changed paths and shares unchanged branches." },
    { id: "fc-rtk-withtypes", kind: "syntax", front: "Typed React-Redux hooks?", back: "`useDispatch.withTypes<AppDispatch>()` and `useSelector.withTypes<RootState>()`" },
    { id: "fc-rtk-selector", kind: "mistake", front: "Why does `useSelector(s => s.list.filter(...))` re-render too often?", back: "It returns a new array after every dispatch; memoise with `createSelector`." },
    { id: "fc-rtk-query", kind: "interview", front: "How does RTK Query refetch after a mutation?", back: "Queries `providesTags`; mutations `invalidatesTags`; invalidated queries refetch automatically." },
  ],

  references: [
    { label: "Redux Toolkit documentation", url: "https://redux-toolkit.js.org/" },
    { label: "Redux Essentials tutorial", url: "https://redux.js.org/tutorials/essentials/part-1-overview-concepts" },
    { label: "RTK 2.0 migration guide", url: "https://redux-toolkit.js.org/usage/migrating-rtk-2" },
    { label: "Immer documentation", url: "https://immerjs.github.io/immer/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const clientStateManagement: Module = {
  slug: "client-state-management",
  title: "Client State Management: Zustand and Redux Toolkit",
  level: "advanced",
  introduction: `When state must be shared by distant components, \`useState\` plus context starts to hurt: prop drilling, providers everywhere and re-renders of every consumer. This module covers the two most widely used external stores: **Zustand 5**, a tiny hook-based store with selector subscriptions, and **Redux Toolkit 2**, the official, opinionated way to write Redux, including Immer reducers, async thunks, normalised entities and RTK Query. You will also learn to separate *client* state from *server* state and choose the right tool for each.`,
  objectives: [
    "Build and consume Zustand stores with precise selectors, middleware and slices",
    "Write modern Redux with configureStore, createSlice, createAsyncThunk and createEntityAdapter",
    "Explain how both libraries subscribe components through useSyncExternalStore and avoid needless re-renders",
    "Choose between Context, Zustand, Redux Toolkit and a server-state library for a given requirement",
  ],
  lessons: [zustand, reduxToolkit],
  quiz: [
    {
      id: "m15-uses",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which React API do both Zustand 5 and React-Redux 9 use to subscribe components to an external store?",
      options: ["useEffect", "useSyncExternalStore", "useContext", "useReducer"],
      answer: 1,
      explanation: "`useSyncExternalStore` subscribes to external stores in a concurrency-safe (tearing-free) way and re-renders only when the snapshot changes.",
    },
    {
      id: "m15-new-ref",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "In both libraries, a selector returning `state.items.filter(...)` causes problems. Which pair of fixes is correct?",
      options: [
        "Zustand: `useShallow`; Redux: `createSelector`",
        "Zustand: `persist`; Redux: `createEntityAdapter`",
        "Zustand: `immer`; Redux: `createAsyncThunk`",
        "Both: wrap the component in `memo`",
      ],
      answer: 0,
      explanation: "Both problems come from unstable references. `useShallow` compares results shallowly; `createSelector` memoises on input references.",
    },
    {
      id: "m15-server-state",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Data fetched from an API (lists, details) is usually best managed by a server-state library such as TanStack Query or RTK Query rather than hand-written store logic.",
      answer: true,
      explanation: "Server state needs caching, deduplication, background refetching and invalidation, which those libraries provide out of the box.",
    },
    {
      id: "m15-merge",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A Zustand store holds `{ count: 1, inc }`. What does `getState()` contain after `setState({ count: 2 })`?",
      options: ["{ count: 2 }", "{ count: 2, inc }", "{ count: 1, inc }", "undefined"],
      answer: 1,
      explanation: "`setState` shallow-merges by default, so `inc` is kept. Pass `true` as the second argument to replace instead.",
    },
    {
      id: "m15-immer",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Where can you safely write \"mutating\" code like `state.items.push(x)`? (Select all that apply)",
      options: [
        "Inside a `createSlice` case reducer",
        "Inside a Zustand `set` callback when using the `immer` middleware",
        "Inside a plain Zustand `set` callback without middleware",
        "Inside a React component on state from `useSelector`",
      ],
      answers: [0, 1],
      explanation: "Only code wrapped by Immer's `produce` receives a draft. Everywhere else, mutations break change detection (and RTK freezes state to catch them).",
    },
  ],
  assignment: {
    title: "One feature, two stores",
    brief: "Build a shopping-cart feature twice: once with Zustand and once with Redux Toolkit, then compare. The cart supports adding, removing and changing quantities, shows a header badge with the item count and a total on the checkout page, and survives reloads.",
    requirements: [
      "Zustand version: a typed store with `persist` (only `items` persisted) and `devtools`, exported selectors returning primitives",
      "Redux version: a `cart` slice using `createEntityAdapter`, typed hooks via `.withTypes()`, and a `createSelector` for the total",
      "Product data is loaded with RTK Query (Redux version) or TanStack Query (Zustand version), not stored by hand",
      "The header badge must not re-render when only the checkout form changes",
    ],
    acceptanceCriteria: [
      "React DevTools Profiler shows the badge re-rendering only when the item count changes",
      "Reloading the page restores the cart in both versions",
      "Reducers/actions are covered by unit tests that run without React",
      "A short README compares lines of code, DevTools experience and re-render behaviour",
    ],
    stretchGoals: [
      "Sync the cart across browser tabs using the `storage` event",
      "Add optimistic quantity updates with rollback when the server rejects them",
    ],
  },
  summary: [
    "External stores avoid context's re-render-everything problem by letting components subscribe to selected slices.",
    "Zustand: `create` returns a hook; `set` shallow-merges; use `useShallow` for object/array selectors; middleware adds persistence and DevTools.",
    "Redux Toolkit: `configureStore` + `createSlice` (Immer) + `createAsyncThunk` + `createEntityAdapter` + `createSelector`.",
    "Keep server data in RTK Query or TanStack Query and ephemeral UI state local.",
  ],
};

export default clientStateManagement;
