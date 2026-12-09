import type { Lesson } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: useReducer (State hooks module)                                    */
/* -------------------------------------------------------------------------- */

const useReducerLesson: Lesson = {
  slug: "usereducer",
  title: "useReducer: Centralising State Transitions",
  level: "intermediate",
  minutes: 40,
  summary: "Move complex update logic into a pure reducer function driven by actions, type it with discriminated unions, test it in isolation and know when it beats useState.",
  objectives: [
    "Write pure reducers that handle typed actions immutably",
    "Use `useReducer` with an initial state and a lazy initialiser",
    "Explain why `dispatch` is stable and how reducers avoid stale closures",
    "Choose between `useState` and `useReducer`, and test reducers without React",
  ],
  keyConcepts: ["Reducer", "Action", "dispatch", "Pure function", "Discriminated union", "Lazy init (third argument)", "Stable dispatch identity", "Reducer testing"],

  what: `\`useReducer\` is an alternative to \`useState\` for state whose updates are complex or come from many places. Instead of calling setters with new values, components **dispatch actions** that describe *what happened*, and a single **reducer** function decides *how the state changes*:

\`\`\`tsx
const [state, dispatch] = useReducer(reducer, initialState);
dispatch({ type: "added", text: "Buy milk" });

function reducer(state, action) {
  // return the next state
}
\`\`\`

A reducer has the signature \`(state, action) => nextState\`, the same shape as the callback of \`Array.prototype.reduce\`, which is where the name comes from. It must be **pure**: no side effects, no mutation, same output for the same inputs.`,

  why: `As components grow, \`useState\` updates scatter across many event handlers: \`setItems\`, \`setError\`, \`setStatus\`, \`setPage\`, each handler touching several of them. That causes:

- **Inconsistent state**: one handler sets \`status = "success"\` but forgets to clear \`error\`.
- **Duplicated logic**: "remove item" is implemented slightly differently in three places.
- **Hard testing**: logic is buried in components and needs rendering to test.
- **Stale closures**: handlers created in old renders compute the next state from old values.

A reducer puts every transition in one place, named by actions. It can be unit-tested as a plain function, logged action by action, and reused (for example with Context, or ported to Redux Toolkit, which is built on the same idea).`,

  how: `On mount, \`useReducer(reducer, initialArg, init?)\` stores \`init ? init(initialArg) : initialArg\` as the state and creates a **\`dispatch\`** function bound to this hook's queue. Like \`setState\`, \`dispatch\` keeps the **same identity** for the component's lifetime.

Calling \`dispatch(action)\` enqueues the action and schedules a re-render; it returns nothing. During the next render React runs the reducer once per queued action, in order: \`state = reducer(state, action)\`. Because each call receives the state produced by the previous one, a reducer always works from the **latest** state, never a stale snapshot.

If the final state is \`Object.is\`-equal to the current one (the reducer returned \`state\` unchanged), React bails out. In fact, \`useState\` is implemented internally as \`useReducer\` with a built-in reducer: \`(state, action) => typeof action === "function" ? action(state) : action\`.`,

  subtopics: [
    {
      title: "Actions: describe what happened",
      body: `An action is a plain object, conventionally with a \`type\` string and whatever data the reducer needs. Name actions after **user intent or events** (\`"item_added"\`, \`"checkout_submitted"\`) rather than setter names (\`"set_items"\`): that keeps the decision of *how* state changes inside the reducer, and makes action logs readable.

Include the **minimal** data: an id rather than the full object, the typed text rather than the new list.`,
    },
    {
      title: "Writing pure reducers",
      body: `Reducers run during render, and React may call them twice in Strict Mode. They must:

- **not mutate** \`state\` (return new objects, as in *Immutable state updates*),
- **not perform side effects** (fetching, timers, storage, logging to analytics, generating random ids),
- **return the current \`state\`** for actions that change nothing,
- **throw** (or at least handle) unknown action types so typos are caught.

A \`switch\` on \`action.type\` with a block per case is the conventional shape. Put ids, timestamps and random values in the **action** (created in the event handler), not in the reducer.`,
      code: {
        language: "typescript",
        code: `function tasksReducer(tasks: Task[], action: TaskAction): Task[] {
  switch (action.type) {
    case "added":
      return [...tasks, { id: action.id, text: action.text, done: false }];
    case "changed":
      return tasks.map((t) => (t.id === action.task.id ? action.task : t));
    case "deleted":
      return tasks.filter((t) => t.id !== action.id);
    default:
      throw new Error("Unknown action: " + (action as { type: string }).type);
  }
}`,
      },
    },
    {
      title: "Typing actions with discriminated unions",
      body: `In TypeScript, model actions as a union of object types sharing a literal \`type\` field. Inside each \`case\`, TypeScript **narrows** \`action\` to the matching member, so \`action.id\` is only available where it exists. An exhaustive check with \`never\` turns a forgotten case into a compile error.`,
      code: {
        language: "typescript",
        code: `type TaskAction =
  | { type: "added"; id: number; text: string }
  | { type: "changed"; task: Task }
  | { type: "deleted"; id: number };

function assertNever(x: never): never {
  throw new Error("Unhandled action: " + JSON.stringify(x));
}
// in the switch: default: return assertNever(action);`,
      },
    },
    {
      title: "Lazy initialisation: the third argument",
      body: `\`useReducer(reducer, initialArg, init)\` calls \`init(initialArg)\` **once**, on mount. Use it when the initial state needs computation (reading storage, building from props). It mirrors the lazy initialiser of \`useState\`. The same \`init\` function is handy for a "reset" action: \`case "reset": return init(action.payload)\`.

Writing \`useReducer(reducer, createInitialState(props))\` instead would call \`createInitialState\` on every render.`,
    },
    {
      title: "useState vs useReducer",
      body: `| Consider | useState | useReducer |
|---|---|---|
| Shape | Independent primitives | Related fields that change together |
| Update logic | Simple, local | Many transitions, many handlers |
| Code size | Less boilerplate | More upfront, less as logic grows |
| Testing | Through components | Pure function, no React needed |
| Debugging | Setter calls | Action log: what happened, in order |
| Next state needs latest state | Updater functions | Built in |

There is no performance difference in general. It is fine to mix both in one component. A good rule: when you find yourself updating several state variables together in multiple handlers, or writing the same update logic twice, reach for a reducer.`,
    },
    {
      title: "Reducer + Context",
      body: `Because \`dispatch\` is stable, it can be provided through Context without causing re-renders, while the state goes through a second context. Deep components then dispatch actions directly instead of receiving a dozen callback props. The full pattern is shown in the Context API lesson (Composition module); stores such as Redux Toolkit and Zustand (part B) extend the same idea with selectors and middleware.`,
    },
  ],

  syntax: {
    body: "The complete, typed `useReducer` setup with a lazy initialiser:",
    code: {
      language: "tsx",
      code: `import { useReducer } from "react";

type State = { count: number; step: number };
type Action =
  | { type: "incremented" }
  | { type: "decremented" }
  | { type: "step_changed"; step: number }
  | { type: "reset"; count: number };

function init(initialCount: number): State {
  return { count: initialCount, step: 1 };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "incremented":
      return { ...state, count: state.count + state.step };
    case "decremented":
      return { ...state, count: state.count - state.step };
    case "step_changed":
      return state.step === action.step ? state : { ...state, step: action.step };
    case "reset":
      return init(action.count);
  }
}

export function Counter({ initialCount }: { initialCount: number }) {
  const [state, dispatch] = useReducer(reducer, initialCount, init);
  return (
    <>
      <p>{state.count}</p>
      <button onClick={() => dispatch({ type: "incremented" })}>+{state.step}</button>
      <button onClick={() => dispatch({ type: "reset", count: initialCount })}>Reset</button>
    </>
  );
}`,
    },
  },

  examples: [
    {
      id: "reducer-basics",
      title: "A reducer is just a function: run it with Array.reduce",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function counterReducer(state, action) {
  switch (action.type) {
    case "incremented":
      return { ...state, count: state.count + 1 };
    case "added":
      return { ...state, count: state.count + action.amount };
    case "reset":
      return { ...state, count: 0 };
    default:
      throw new Error("Unknown action: " + action.type);
  }
}

const actions = [
  { type: "incremented" },
  { type: "added", amount: 10 },
  { type: "incremented" },
];

// The same thing React does with a queue of dispatched actions:
const finalState = actions.reduce(counterReducer, { count: 0 });
console.log(finalState);

try {
  counterReducer(finalState, { type: "incremnted" }); // typo
} catch (error) {
  console.log(error.message);
}`,
      expectedOutput: `{ count: 12 }
Unknown action: incremnted`,
      explanation: "A list of actions folded through a reducer gives the final state, which is literally what `Array.prototype.reduce` does and what React does with queued dispatches. Throwing on unknown types turns a silent typo into an immediate, obvious error.",
    },
    {
      id: "mini-usereducer",
      title: "Modelling useReducer: stable dispatch and queued actions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createReducerHook(reducer, initialArg, init) {
  let state = init ? init(initialArg) : initialArg; // lazy init runs once
  const queue = [];
  const dispatch = (action) => { queue.push(action); }; // created once: stable

  function render() {
    for (const action of queue) state = reducer(state, action);
    queue.length = 0;
    return [state, dispatch];
  }
  return render;
}

const todos = (state, action) => {
  switch (action.type) {
    case "added":
      return [...state, { id: action.id, text: action.text }];
    case "removed":
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
};

let initCalls = 0;
const render = createReducerHook(todos, ["Buy milk"], (texts) => {
  initCalls++;
  return texts.map((text, i) => ({ id: i, text }));
});

const [first, dispatch1] = render();
dispatch1({ type: "added", id: 1, text: "Walk dog" });
dispatch1({ type: "removed", id: 0 });
const [second, dispatch2] = render();

console.log(first.map((t) => t.text));
console.log(second.map((t) => t.text));
console.log("init calls:", initCalls, "| dispatch stable:", dispatch1 === dispatch2);`,
      expectedOutput: `[ 'Buy milk' ]
[ 'Walk dog' ]
init calls: 1 | dispatch stable: true`,
      explanation: "`init` runs only once. `dispatch` only enqueues; the reducer runs on the next render for each queued action, in order, each time receiving the result of the previous one. The first render's array is untouched because the reducer returns new arrays. `dispatch` is the same function across renders, which is why it is safe to pass down or put in context.",
    },
    {
      id: "fetch-state-machine",
      title: "Advanced: a fetch state machine that cannot be inconsistent",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type State<T> =
  | { status: "idle" }
  | { status: "loading"; requestId: number }
  | { status: "success"; data: T }
  | { status: "error"; error: string };

type Action<T> =
  | { type: "started"; requestId: number }
  | { type: "succeeded"; requestId: number; data: T }
  | { type: "failed"; requestId: number; error: string };

function fetchReducer<T>(state: State<T>, action: Action<T>): State<T> {
  switch (action.type) {
    case "started":
      return { status: "loading", requestId: action.requestId };
    case "succeeded":
    case "failed":
      // Ignore responses from requests that are no longer current (race condition guard)
      if (state.status !== "loading" || state.requestId !== action.requestId) return state;
      return action.type === "succeeded"
        ? { status: "success", data: action.data }
        : { status: "error", error: action.error };
  }
}

let s: State<string[]> = { status: "idle" };
s = fetchReducer(s, { type: "started", requestId: 1 });
s = fetchReducer(s, { type: "started", requestId: 2 });                 // user typed again
s = fetchReducer(s, { type: "succeeded", requestId: 1, data: ["old"] }); // stale response
console.log(s.status);
s = fetchReducer(s, { type: "succeeded", requestId: 2, data: ["new"] });
console.log(s);`,
      expectedOutput: `loading
{ status: 'success', data: [ 'new' ] }`,
      explanation: "Modelling the state as a discriminated union makes impossible combinations (data *and* error, or loading with stale data) unrepresentable. The reducer also guards against out-of-order responses by comparing request ids: the stale response for request 1 returns the same state, so React would bail out. This logic is testable without rendering or mocking `fetch`.",
    },
    {
      id: "form-reducer-tsx",
      title: "Real-world: multi-step signup form",
      level: "real-world",
      language: "tsx",
      code: `import { useReducer } from "react";

type Fields = { email: string; password: string; company: string };
type State = { step: 1 | 2 | 3; fields: Fields; errors: Partial<Record<keyof Fields, string>> };
type Action =
  | { type: "field_changed"; field: keyof Fields; value: string }
  | { type: "next_clicked" }
  | { type: "back_clicked" };

const initialState: State = { step: 1, fields: { email: "", password: "", company: "" }, errors: {} };

function validate(step: State["step"], f: Fields): State["errors"] {
  if (step === 1 && !f.email.includes("@")) return { email: "Enter a valid email" };
  if (step === 2 && f.password.length < 12) return { password: "Use at least 12 characters" };
  return {};
}

function signupReducer(state: State, action: Action): State {
  switch (action.type) {
    case "field_changed":
      return {
        ...state,
        fields: { ...state.fields, [action.field]: action.value },
        errors: { ...state.errors, [action.field]: undefined },
      };
    case "next_clicked": {
      const errors = validate(state.step, state.fields);
      if (Object.keys(errors).length > 0) return { ...state, errors };
      return state.step < 3 ? { ...state, step: (state.step + 1) as State["step"] } : state;
    }
    case "back_clicked":
      return state.step > 1 ? { ...state, step: (state.step - 1) as State["step"], errors: {} } : state;
  }
}

export function SignupWizard() {
  const [state, dispatch] = useReducer(signupReducer, initialState);
  const { step, fields, errors } = state;
  return (
    <form onSubmit={(e) => { e.preventDefault(); dispatch({ type: "next_clicked" }); }}>
      {step === 1 && (
        <input
          value={fields.email}
          onChange={(e) => dispatch({ type: "field_changed", field: "email", value: e.target.value })}
          aria-invalid={!!errors.email}
        />
      )}
      {/* steps 2 and 3 … */}
      {errors.email && <p role="alert">{errors.email}</p>}
      {step > 1 && <button type="button" onClick={() => dispatch({ type: "back_clicked" })}>Back</button>}
      <button type="submit">{step === 3 ? "Create account" : "Next"}</button>
    </form>
  );
}`,
      explanation: "Validation, step navigation and error clearing are all in one reducer, so no handler can forget to clear an error or skip validation. The component is reduced to rendering and dispatching. Each rule is a unit test away: `signupReducer(stateAtStep2, { type: \"next_clicked\" })` must return a password error.",
    },
  ],

  visualization: {
    id: "react-stale-closure",
    caption: "Compare a handler that computes the next state from the value it captured with one that dispatches an action. A delayed callback using the captured value overwrites newer updates; the reducer always receives the latest queued state, so no update is lost.",
  },

  internals: `### useState is useReducer

In React's source, \`useState\` calls the same internal machinery as \`useReducer\`, passing a built-in \`basicStateReducer\`:

\`\`\`js
function basicStateReducer(state, action) {
  return typeof action === "function" ? action(state) : action;
}
\`\`\`

So everything about the update queue from *useState in depth* (queued updates, priority lanes, \`Object.is\` bail-out, stable dispatcher identity) applies equally to \`useReducer\`.

### Where the reducer runs

\`dispatch\` creates an update holding the action and appends it to the hook's queue. The reducer runs **during the render phase** of the component that owns the hook, once per queued update, in order. Historically React also tried to compute the next state *eagerly* inside \`dispatch\` to bail out early; for \`useReducer\` this eager path was removed (React 18) because the reducer could close over props from the next render, so the reducer now always runs during render. That is one more reason reducers must be pure and cheap.

### Strict Mode double invocation

In development with \`<StrictMode>\`, React calls your reducer twice for each action and discards one result. A pure reducer produces identical results; one that mutates \`state\` or pushes to an external array will reveal the bug immediately.

### Why dispatch never changes

\`dispatch\` is created once on mount and bound to the fiber and the hook's queue. It does not close over any render's state, which is why it can be safely passed through context, to memoised children, or omitted from effect dependencies.`,

  mistakes: [
    {
      title: "Mutating state inside the reducer",
      explanation: "Returning the same (mutated) object makes React bail out, and Strict Mode's double invocation applies the mutation twice. Always return new objects.",
      wrong: {
        language: "typescript",
        code: `case "added":
  state.items.push(action.item);
  return state;`,
      },
      right: {
        language: "typescript",
        code: `case "added":
  return { ...state, items: [...state.items, action.item] };`,
      },
    },
    {
      title: "Side effects or randomness in the reducer",
      explanation: "Reducers run during render and may run twice. Generate ids, timestamps and random values in the event handler and put them in the action; do network calls and storage writes in handlers or effects.",
      wrong: {
        language: "typescript",
        code: `case "added":
  fetch("/api/todos", { method: "POST" });            // side effect
  return [...todos, { id: crypto.randomUUID(), text: action.text }]; // non-deterministic`,
      },
      right: {
        language: "typescript",
        code: `// handler
const id = crypto.randomUUID();
dispatch({ type: "added", id, text });
void saveTodo({ id, text });

// reducer
case "added":
  return [...todos, { id: action.id, text: action.text }];`,
      },
    },
    {
      title: "Reading state right after dispatch",
      explanation: "`dispatch` does not update the current render's `state` variable; it schedules the next render. Compute the expected next state with the reducer if you need it immediately.",
      wrong: { language: "tsx", code: `dispatch({ type: "incremented" });\nconsole.log(state.count); // still the old value` },
      right: { language: "tsx", code: `const next = reducer(state, { type: "incremented" });\ndispatch({ type: "incremented" });\nconsole.log(next.count);` },
    },
    {
      title: "Forgetting to spread the rest of the state",
      explanation: "Returning only the field you changed drops every other field. Spread the previous state and override.",
      wrong: { language: "typescript", code: `case "step_changed":\n  return { step: action.step }; // count is lost` },
      right: { language: "typescript", code: `case "step_changed":\n  return { ...state, step: action.step };` },
    },
  ],

  bestPractices: [
    "Name actions after what happened (`item_added`), not how to change state (`set_items`).",
    "Keep reducers pure: no mutation, no side effects, no randomness; return `state` for no-ops.",
    "Type actions as a discriminated union and add an exhaustive `never` check.",
    "Throw on unknown action types to catch typos early.",
    "Unit-test reducers directly with input state, action and expected output.",
    "Use the third argument for expensive or prop-derived initial state, and reuse `init` for reset actions.",
    "Provide `dispatch` through its own context to let deep components send actions without re-rendering on state changes.",
  ],

  interview: [
    {
      question: "What is a reducer and what rules must it follow?",
      answer: "A function `(state, action) => nextState` that computes the next state from the current state and an action describing what happened. It must be pure: no mutation of its inputs, no side effects, deterministic output, and it must return the existing state when nothing changes so React can bail out.",
      level: "beginner",
    },
    {
      question: "When would you choose useReducer over useState?",
      answer: "When several pieces of state change together, when many event handlers update the same state in different ways, when the next state depends on the previous state in non-trivial ways, or when you want the update logic unit-tested and debuggable as a sequence of actions. For a few independent values, `useState` is simpler.",
      level: "intermediate",
    },
    {
      question: "Why is `dispatch` guaranteed to be stable, and why does that matter?",
      answer: "React creates `dispatch` once on mount, bound to the fiber and the hook's update queue, and it doesn't capture any render's state. Because its identity never changes, it doesn't need to appear in dependency arrays, it doesn't break `memo` on children that receive it, and it can be put in a context that never triggers re-renders.",
      level: "intermediate",
    },
    {
      question: "How does useReducer relate to useState internally, and how does it help with stale closures?",
      answer: "`useState` is implemented with the same hook machinery, using a built-in reducer that applies updater functions or replaces the value. With `useReducer`, handlers only describe what happened; the reducer is applied during render to the latest queued state, so a callback created in an old render can dispatch an action without reading stale state.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cart-reducer",
      title: "Write a cart reducer",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`cartReducer(state, action)\` for state \`{ items: [{ id, qty }] }\` handling:

- \`{ type: "added", id }\`: if the id exists, increase its \`qty\` by 1; otherwise append \`{ id, qty: 1 }\`.
- \`{ type: "quantity_changed", id, qty }\`: set the quantity; if \`qty <= 0\`, remove the item.
- \`{ type: "cleared" }\`: empty the cart; if it is already empty, return the **same** state object.
- Any other type: throw \`new Error("Unknown action: " + action.type)\`.

Never mutate \`state\`.`,
      requirements: ["Pure and immutable", "Same state returned for no-op clear", "Throw on unknown actions"],
      starter: `function cartReducer(state, action) {
  switch (action.type) {
    case "added":
      state.items.push({ id: action.id, qty: 1 });
      return state;
    default:
      return state;
  }
}
`,
      hints: [
        "For `added`, use `some` to check existence, then `map` with a spread, or append with spread.",
        "For `quantity_changed`, `filter` when `qty <= 0`, otherwise `map`.",
        "For `cleared`, `return state.items.length === 0 ? state : { ...state, items: [] }`.",
      ],
      tests: [
        { description: "adds a new item", call: "cartReducer({ items: [] }, { type: 'added', id: 'a' })", expected: { items: [{ id: "a", qty: 1 }] } },
        { description: "increments an existing item", call: "cartReducer({ items: [{ id: 'a', qty: 2 }] }, { type: 'added', id: 'a' })", expected: { items: [{ id: "a", qty: 3 }] } },
        { description: "quantity 0 removes", call: "cartReducer({ items: [{ id: 'a', qty: 2 }, { id: 'b', qty: 1 }] }, { type: 'quantity_changed', id: 'a', qty: 0 })", expected: { items: [{ id: "b", qty: 1 }] } },
        {
          description: "does not mutate the previous state",
          call: "(() => { const s = { items: [{ id: 'a', qty: 1 }] }; cartReducer(s, { type: 'added', id: 'a' }); cartReducer(s, { type: 'added', id: 'b' }); return s; })()",
          expected: { items: [{ id: "a", qty: 1 }] },
        },
        { description: "clearing an empty cart returns the same object", call: "(() => { const s = { items: [] }; return cartReducer(s, { type: 'cleared' }) === s; })()", expected: true, hidden: true },
        {
          description: "unknown action throws",
          call: "(() => { try { cartReducer({ items: [] }, { type: 'nope' }); return 'no error'; } catch (e) { return e.message; } })()",
          expected: "Unknown action: nope",
          hidden: true,
        },
      ],
      solution: `function cartReducer(state, action) {
  switch (action.type) {
    case "added": {
      const exists = state.items.some((i) => i.id === action.id);
      return {
        ...state,
        items: exists
          ? state.items.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i))
          : [...state.items, { id: action.id, qty: 1 }],
      };
    }
    case "quantity_changed":
      return {
        ...state,
        items:
          action.qty <= 0
            ? state.items.filter((i) => i.id !== action.id)
            : state.items.map((i) => (i.id === action.id ? { ...i, qty: action.qty } : i)),
      };
    case "cleared":
      return state.items.length === 0 ? state : { ...state, items: [] };
    default:
      throw new Error("Unknown action: " + action.type);
  }
}`,
      explanation: "Each case builds a new state with spreads, `map` and `filter`, leaving the previous state untouched so React (and tests) can compare snapshots. Returning the same object for a no-op lets React bail out, and throwing on unknown types surfaces typos instantly.",
    },
    {
      kind: "code",
      id: "undo-reducer",
      title: "Add undo/redo to any reducer",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`withHistory(reducer)\` that returns a new reducer over the state \`{ past: [], present, future: [] }\`.

- \`{ type: "undo" }\`: move \`present\` to the front of \`future\` and pop the last item of \`past\` into \`present\`. If \`past\` is empty, return the same state.
- \`{ type: "redo" }\`: the mirror image. If \`future\` is empty, return the same state.
- Any other action: compute \`next = reducer(present, action)\`. If \`next === present\`, return the same state; otherwise push \`present\` onto \`past\`, set \`present\` to \`next\` and clear \`future\`.`,
      requirements: ["Pure, no mutation", "No-ops return the same state object", "New actions clear the redo stack"],
      starter: `function withHistory(reducer) {
  return function (state, action) {
    return { ...state, present: reducer(state.present, action) };
  };
}
`,
      hints: [
        "Handle `undo` and `redo` first; delegate every other action to `reducer`.",
        "`past.slice(0, -1)` and `past[past.length - 1]` give the remaining past and the previous state.",
        "For a normal action: `{ past: [...past, present], present: next, future: [] }`.",
      ],
      tests: [
        {
          description: "records history and undoes",
          call: `(() => {
  const counter = (s, a) => (a.type === "inc" ? s + 1 : s);
  const r = withHistory(counter);
  let s = { past: [], present: 0, future: [] };
  s = r(s, { type: "inc" });
  s = r(s, { type: "inc" });
  s = r(s, { type: "undo" });
  return s;
})()`,
          expected: { past: [0], present: 1, future: [2] },
        },
        {
          description: "redo restores, new action clears future",
          call: `(() => {
  const counter = (s, a) => (a.type === "inc" ? s + 1 : s);
  const r = withHistory(counter);
  let s = { past: [0, 1], present: 2, future: [] };
  s = r(s, { type: "undo" });
  s = r(s, { type: "redo" });
  const afterRedo = s.present;
  s = r(s, { type: "undo" });
  s = r(s, { type: "inc" });
  return [afterRedo, s];
})()`,
          expected: [2, { past: [0, 1], present: 2, future: [] }],
        },
        {
          description: "no-ops return the same object",
          call: `(() => {
  const r = withHistory((s) => s);
  const s = { past: [], present: 5, future: [] };
  return [r(s, { type: "undo" }) === s, r(s, { type: "redo" }) === s, r(s, { type: "other" }) === s];
})()`,
          expected: [true, true, true],
          hidden: true,
        },
      ],
      solution: `function withHistory(reducer) {
  return function historyReducer(state, action) {
    const { past, present, future } = state;
    if (action.type === "undo") {
      if (past.length === 0) return state;
      return {
        past: past.slice(0, -1),
        present: past[past.length - 1],
        future: [present, ...future],
      };
    }
    if (action.type === "redo") {
      if (future.length === 0) return state;
      return {
        past: [...past, present],
        present: future[0],
        future: future.slice(1),
      };
    }
    const next = reducer(present, action);
    if (next === present) return state;
    return { past: [...past, present], present: next, future: [] };
  };
}`,
      explanation: "This is a *higher-order reducer*: it wraps any pure reducer and adds behaviour without the inner reducer knowing. It only works because states are immutable snapshots: storing `present` in `past` is safe since nothing will mutate it later. Returning the same object for no-ops keeps React's bail-out working.",
    },
    {
      kind: "self-check",
      id: "refactor-to-reducer",
      title: "Refactor scattered useState into a reducer",
      difficulty: "medium",
      language: "tsx",
      prompt: `Refactor this component to \`useReducer\` with typed actions:

\`\`\`tsx
function Search() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setStatus("loading");
    try {
      setResults(await search(query));
      setStatus("idle");
    } catch (e) {
      setStatus("error");
      setError(String(e)); // results are not cleared, error never reset on success
    }
  }
  /* … */
}
\`\`\``,
      requirements: ["A single state object", "Action union named after events", "Side effects stay in the handler"],
      hints: ["Actions could be `query_changed`, `search_started`, `search_succeeded`, `search_failed`.", "Make sure success clears the error and failure clears stale results."],
      checklist: [
        "`useReducer` replaces all four `useState` calls",
        "Actions describe events, not setters",
        "`search_succeeded` clears `error`; `search_failed` clears `results`",
        "`search(query)` is still awaited in the event handler, not in the reducer",
        "The reducer has a `default`/exhaustive branch",
      ],
      solution: `type State = { query: string; results: Result[]; status: "idle" | "loading" | "error"; error: string | null };
type Action =
  | { type: "query_changed"; query: string }
  | { type: "search_started" }
  | { type: "search_succeeded"; results: Result[] }
  | { type: "search_failed"; error: string };

function searchReducer(state: State, action: Action): State {
  switch (action.type) {
    case "query_changed":
      return { ...state, query: action.query };
    case "search_started":
      return { ...state, status: "loading", error: null };
    case "search_succeeded":
      return { ...state, status: "idle", results: action.results, error: null };
    case "search_failed":
      return { ...state, status: "error", results: [], error: action.error };
  }
}

function Search() {
  const [state, dispatch] = useReducer(searchReducer, { query: "", results: [], status: "idle", error: null });
  async function run() {
    dispatch({ type: "search_started" });
    try {
      dispatch({ type: "search_succeeded", results: await search(state.query) });
    } catch (e) {
      dispatch({ type: "search_failed", error: String(e) });
    }
  }
  /* … */
}`,
      explanation: "Every transition now sets all related fields consistently in one place, fixing the stale-error and stale-results bugs. The async work stays in the handler because reducers must be pure; the reducer only records what happened.",
    },
  ],

  quiz: [
    {
      id: "q-reduce-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const r = (s, a) => (a.type === "add" ? s + a.n : a.type === "double" ? s * 2 : s);\nconsole.log([{ type: "add", n: 3 }, { type: "double" }, { type: "noop" }].reduce(r, 1));` },
      options: ["8", "7", "5", "4"],
      answer: 0,
      explanation: "1 + 3 = 4, doubled = 8, noop leaves 8.",
    },
    {
      id: "q-dispatch-return",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does `dispatch(action)` return?",
      options: ["The next state", "A promise of the next state", "Nothing (undefined)", "The action"],
      answer: 2,
      explanation: "`dispatch` only enqueues the action and schedules a render. The new state appears on the next render.",
    },
    {
      id: "q-lazy-third",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which call runs `createInitialState(userId)` only on mount?",
      options: [
        "`useReducer(reducer, createInitialState(userId))`",
        "`useReducer(reducer, userId, createInitialState)`",
        "`useReducer(createInitialState, reducer)`",
        "`useReducer(reducer, () => userId)`",
      ],
      answer: 1,
      explanation: "The third argument is an initialiser called with the second argument once. The first option evaluates the call on every render.",
    },
    {
      id: "q-impure",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "In development, each “Add” click adds two todos. Why?",
      code: { language: "typescript", code: `const log: Todo[] = [];\nfunction reducer(state: Todo[], action: Action) {\n  if (action.type === "added") {\n    log.push(action.todo);\n    return [...log];\n  }\n  return state;\n}` },
      options: [
        "Click events fire twice in development",
        "The reducer mutates an external array; Strict Mode calls reducers twice, so the push happens twice",
        "`dispatch` is called twice by React",
        "Spread duplicates items",
      ],
      answer: 1,
      explanation: "Strict Mode double-invokes reducers to expose impurity. A pure reducer would return a new array built from `state` and the action payload instead of mutating an external array.",
    },
    {
      id: "q-usestate-impl",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "Internally, `useState` is implemented on top of the same machinery as `useReducer`, with a built-in reducer.",
      answer: true,
      explanation: "React's `basicStateReducer` applies updater functions or replaces the value; `useState` is essentially `useReducer(basicStateReducer, initial)`.",
    },
    {
      id: "q-when-reducer",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are good signals to switch from `useState` to `useReducer`? (Select all that apply)",
      options: [
        "Several state variables are updated together in many handlers",
        "A single boolean toggles a dropdown",
        "You want to unit-test state transitions without rendering",
        "The same update logic is duplicated across handlers",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "A single toggle is simplest with `useState`.", null, null],
      explanation: "Reducers pay off for related, multi-source updates and testable logic; trivial state stays with `useState`.",
    },
  ],

  recap: [
    "`useReducer(reducer, initialArg, init?)` returns `[state, dispatch]`; components dispatch actions describing what happened.",
    "Reducers are pure `(state, action) => nextState` functions: no mutation, no side effects, return `state` for no-ops.",
    "Queued actions are applied in order during the next render, always to the latest state.",
    "`dispatch` has a stable identity; it returns nothing.",
    "Type actions as discriminated unions; test reducers as plain functions.",
    "`useState` is a special case of `useReducer`; choose the reducer when update logic grows.",
  ],

  flashcards: [
    { id: "fc-reducer", kind: "definition", front: "Reducer", back: "A pure function `(state, action) => nextState`." },
    { id: "fc-usereducer-syntax", kind: "syntax", front: "useReducer with lazy init?", back: "`const [state, dispatch] = useReducer(reducer, initialArg, init)` → `init(initialArg)` runs once." },
    { id: "fc-dispatch", kind: "concept", front: "Is `dispatch` stable?", back: "Yes. Same identity for the component's lifetime: safe in context, memo props and effect deps." },
    { id: "fc-random", kind: "mistake", front: "Generating `crypto.randomUUID()` inside a reducer: why is it wrong?", back: "Reducers must be deterministic (Strict Mode calls them twice). Create ids in the handler and pass them in the action." },
    { id: "fc-vs", kind: "interview", front: "useState vs useReducer?", back: "useState for simple independent values; useReducer when related state changes together via many events, or you want testable, logged transitions." },
  ],

  references: [
    { label: "react.dev: useReducer", url: "https://react.dev/reference/react/useReducer" },
    { label: "react.dev: Extracting state logic into a reducer", url: "https://react.dev/learn/extracting-state-logic-into-a-reducer" },
    { label: "react.dev: Scaling up with reducer and context", url: "https://react.dev/learn/scaling-up-with-reducer-and-context" },
    { label: "TypeScript handbook: Discriminated unions", url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions" },
  ],
};

export default useReducerLesson;
