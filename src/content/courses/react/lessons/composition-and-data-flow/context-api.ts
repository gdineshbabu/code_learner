import type { Lesson } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 3: Context API                                                      */
/* -------------------------------------------------------------------------- */

export const contextApi: Lesson = {
  slug: "context-api",
  title: "The Context API: Passing Data Deeply",
  level: "intermediate",
  minutes: 40,
  summary: "Provide values to an entire subtree with createContext, read them with useContext or use, and keep context fast by stabilising values and splitting contexts.",
  objectives: [
    "Create, provide and consume a context in React 19",
    "Explain default values and how the nearest provider is found",
    "Predict which components re-render when a context value changes",
    "Combine context with a reducer and decide when context is the wrong tool",
  ],
  keyConcepts: ["createContext", "Provider", "useContext", "use(Context)", "Default value", "Nearest provider", "Value identity", "Split contexts", "Context + reducer"],

  what: `**Context** lets a parent make a value available to **every component below it**, at any depth, without passing it through props at each level.

It has three parts:

1. **\`createContext(defaultValue)\`** creates a context object.
2. A **provider** wraps a subtree and supplies the current value. In React 19 you render the context itself: \`<ThemeContext value="dark">\`. (Before React 19 you wrote \`<ThemeContext.Provider value="dark">\`, which still works but is planned for deprecation.)
3. A **consumer** reads the value with the **\`useContext(ThemeContext)\`** hook or, since React 19, **\`use(ThemeContext)\`**.

Typical uses: theme, current user/session, locale, feature flags, routing, and the state of compound components such as tabs or forms.`,

  why: `Some data is needed by many components at many depths. Passing the current theme or the signed-in user through every intermediate component (**prop drilling**) makes those components depend on data they never use, and every refactor touches all of them.

Context solves this by letting the consumer "reach up" to the nearest provider. It also gives libraries a clean way to share state between cooperating components (\`<Tabs>\` and \`<Tab>\`, \`<Form>\` and \`<Field>\`) without exposing it to the user.

But context is not free: every consumer re-renders when the provided value changes, so it is a *dependency-injection* tool, not a general state-management solution.`,

  how: `When React renders a provider, it pushes the provided value onto an internal **stack for that context** and pops it when it leaves the provider's subtree. While rendering inside, \`useContext(Ctx)\` simply reads the top of that stack, which is the value of the **nearest provider above** the component. If there is no provider, the stack is empty and the **default value** passed to \`createContext\` is returned.

When a provider re-renders with a value that is **not \`Object.is\`-equal** to the previous one, React walks the subtree below it, finds every fiber that reads that context, and schedules it to re-render, **even if components in between are memoised** or skipped. Components that don't read the context are not affected by the context change itself.

\`use(Ctx)\` reads the same value but, unlike hooks, may be called inside conditions and loops (it must still be called during render, in a component or hook).`,

  subtopics: [
    {
      title: "Creating and providing a context",
      body: `Create contexts at module level and export them (or, better, export a provider component and a hook). In React 19 the context object is itself a valid provider element.

> [!INFO]
> React 19 introduced \`<Context value>\` as the provider. \`<Context.Provider>\` continues to work; the React team has said a codemod will be provided before it is deprecated. \`<Context.Consumer>\` (render-prop consumer) is legacy.`,
      code: {
        language: "tsx",
        code: `import { createContext } from "react";

export type Theme = "light" | "dark";
export const ThemeContext = createContext<Theme>("light");

function App() {
  return (
    <ThemeContext value="dark">          {/* React 19 */}
      <Page />
    </ThemeContext>
  );
}
// React 18 and earlier: <ThemeContext.Provider value="dark">…</ThemeContext.Provider>`,
      },
    },
    {
      title: "Consuming: useContext and use",
      body: `\`useContext(Ctx)\` follows the Rules of Hooks: top level of a component or custom hook, unconditionally.

\`use(Ctx)\` (React 19) returns the same value but may be called conditionally, for example after an early return. \`use\` can also unwrap promises (covered with Suspense in part B).`,
      code: {
        language: "tsx",
        code: `import { use, useContext } from "react";

function Button({ children }) {
  const theme = useContext(ThemeContext);
  return <button className={\`btn-\${theme}\`}>{children}</button>;
}

function Hint({ show }: { show: boolean }) {
  if (!show) return null;
  const theme = use(ThemeContext); // allowed after an early return
  return <p className={\`hint-\${theme}\`}>Tip: press ? for shortcuts</p>;
}`,
      },
    },
    {
      title: "Default values and the nearest provider",
      body: `The default value is used **only when there is no provider above** the consumer. It is not used when a provider passes \`undefined\`. Providers can be nested: inner providers override outer ones for their subtree, which is useful for "a dark sidebar inside a light page" or for nested heading levels.

A common pattern is a \`null\` default plus a custom hook that throws a helpful error when the provider is missing.`,
      code: {
        language: "tsx",
        code: `const AuthContext = createContext<AuthValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (value === null) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}`,
      },
    },
    {
      title: "Re-renders and value identity",
      body: `Every consumer re-renders when the provider's \`value\` changes identity. Passing an object literal, \`value={{ user, login }}\`, creates a **new object on every render of the provider**, so all consumers re-render whenever the provider's parent re-renders, even if \`user\` did not change.

Fixes:

- Memoise the object with \`useMemo\` and the functions with \`useCallback\` (or let the React Compiler do it, part B).
- **Split contexts** by update frequency: a \`ThemeContext\` that rarely changes, a \`CartContext\` that changes often.
- Split **state and dispatch** into two contexts, because \`dispatch\` from \`useReducer\` never changes identity.`,
    },
    {
      title: "Context + reducer for app-level state",
      body: `For moderately complex shared state, combine \`useReducer\` (see the useReducer lesson in State hooks) with two contexts: one for the state, one for \`dispatch\`. Components that only dispatch actions read the dispatch context and never re-render because of state changes.

For large, frequently-updated global state, prefer a store with selector subscriptions (Zustand, Redux Toolkit, covered in part B), which re-render only the components whose selected slice changed.`,
    },
    {
      title: "When not to use context",
      body: `- Data needed only one or two levels down: pass props.
- Prop drilling through layout components: try composition (\`children\`) first.
- Rapidly changing values read by many components (mouse position, text typed in a large form): context re-renders every consumer; use local state or a store with selectors.
- Server data (lists, caches): use a data-fetching library such as TanStack Query (part B).`,
    },
  ],

  syntax: {
    body: "A complete, production-style context module: typed context, provider component with a memoised value, and a guarded hook.",
    code: {
      language: "tsx",
      code: `import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
type ThemeValue = { theme: Theme; toggle: () => void };

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const toggle = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);
  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const value = use(ThemeContext);
  if (!value) throw new Error("useTheme must be used within <ThemeProvider>");
  return value;
}`,
    },
  },

  examples: [
    {
      id: "provider-stack",
      title: "Modelling it: the provider stack and default values",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// React keeps a value stack per context while rendering.
function createContext(defaultValue) {
  return { defaultValue, stack: [] };
}
function useContext(ctx) {
  return ctx.stack.length ? ctx.stack[ctx.stack.length - 1] : ctx.defaultValue;
}
function provide(ctx, value, renderChildren) {
  ctx.stack.push(value);   // entering the provider
  renderChildren();
  ctx.stack.pop();         // leaving the provider's subtree
}

const Theme = createContext("light");

console.log("outside:", useContext(Theme));
provide(Theme, "dark", () => {
  console.log("inside dark:", useContext(Theme));
  provide(Theme, "high-contrast", () => {
    console.log("nested:", useContext(Theme));
  });
  console.log("back in dark:", useContext(Theme));
});
console.log("after:", useContext(Theme));`,
      expectedOutput: `outside: light
inside dark: dark
nested: high-contrast
back in dark: dark
after: light`,
      explanation: "This mirrors React's internal `pushProvider`/`popProvider`: a consumer always sees the top of the stack, which is the nearest provider above it. With no provider the default value is returned. Nested providers override outer ones only within their own subtree.",
    },
    {
      id: "identity-propagation",
      title: "Which consumers re-render? Object.is on the value",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simulate a provider re-rendering three times and notifying consumers.
const consumers = ["Header", "Avatar", "Settings"];
let previous;

function renderProvider(value, label) {
  const changed = !Object.is(previous, value);
  previous = value;
  console.log(label + ": " + (changed ? "re-render " + consumers.join(", ") : "consumers skipped"));
}

const user = { name: "Ada" };

renderProvider({ user }, "render 1 (literal)");      // first value
renderProvider({ user }, "render 2 (literal)");      // new object, same content

const memoValue = { user };                          // what useMemo would keep
renderProvider(memoValue, "render 3 (memoised)");
renderProvider(memoValue, "render 4 (memoised)");`,
      expectedOutput: `render 1 (literal): re-render Header, Avatar, Settings
render 2 (literal): re-render Header, Avatar, Settings
render 3 (memoised): re-render Header, Avatar, Settings
render 4 (memoised): consumers skipped`,
      explanation: "React compares the provided value with `Object.is`. A new object literal on each render counts as a change even when its contents are identical, so every consumer re-renders. Keeping the same object (as `useMemo` does when dependencies are unchanged) lets React skip them.",
    },
    {
      id: "auth-context",
      title: "Real-world: an auth context with a guarded hook",
      level: "real-world",
      language: "tsx",
      code: `import { createContext, use, useMemo, useState, type ReactNode } from "react";

type User = { id: string; name: string; role: "admin" | "member" };
type AuthValue = {
  user: User | null;
  signIn: (user: User) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ initialUser, children }: { initialUser: User | null; children: ReactNode }) {
  const [user, setUser] = useState(initialUser);

  const value = useMemo<AuthValue>(
    () => ({ user, signIn: setUser, signOut: () => setUser(null) }),
    [user],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

// Anywhere in the tree, no prop drilling:
function AccountMenu() {
  const { user, signOut } = useAuth();
  if (!user) return <a href="/login">Sign in</a>;
  return <button onClick={signOut}>Sign out {user.name}</button>;
}`,
      explanation: "The provider component hides `useState` and the context object; the module exports only `AuthProvider` and `useAuth`. The `null` default plus a throwing hook turns a missing provider into a clear error rather than a confusing `undefined`. `useMemo` keeps the value stable while `user` is unchanged.",
    },
    {
      id: "context-reducer",
      title: "Advanced: split state and dispatch contexts",
      level: "advanced",
      language: "tsx",
      code: `import { createContext, use, useReducer, type Dispatch, type ReactNode } from "react";

type Todo = { id: number; text: string; done: boolean };
type Action =
  | { type: "added"; id: number; text: string }
  | { type: "toggled"; id: number };

function todosReducer(todos: Todo[], action: Action): Todo[] {
  switch (action.type) {
    case "added":
      return [...todos, { id: action.id, text: action.text, done: false }];
    case "toggled":
      return todos.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t));
  }
}

const TodosContext = createContext<Todo[] | null>(null);
const TodosDispatchContext = createContext<Dispatch<Action> | null>(null);

export function TodosProvider({ children }: { children: ReactNode }) {
  const [todos, dispatch] = useReducer(todosReducer, []);
  return (
    <TodosContext value={todos}>
      <TodosDispatchContext value={dispatch}>{children}</TodosDispatchContext>
    </TodosContext>
  );
}

export const useTodos = () => use(TodosContext)!;
export const useTodosDispatch = () => use(TodosDispatchContext)!;

// AddTodo reads only dispatch, whose identity never changes,
// so it does not re-render when the list changes.
let nextId = 1;
function AddTodo() {
  const dispatch = useTodosDispatch();
  return <button onClick={() => dispatch({ type: "added", id: nextId++, text: "New task" })}>Add</button>;
}`,
      explanation: "`dispatch` from `useReducer` is stable for the component's lifetime, so a context that provides only `dispatch` never triggers re-renders. Components that only send actions subscribe to that context; components that display the list subscribe to `TodosContext`. This is the scalable pattern recommended in react.dev's \"Scaling up with reducer and context\".",
    },
    {
      id: "nested-levels",
      title: "Nested providers: automatic heading levels",
      level: "intermediate",
      language: "tsx",
      code: `import { createContext, use, type ReactNode } from "react";

const LevelContext = createContext(1);

export function Section({ children }: { children: ReactNode }) {
  const level = use(LevelContext);
  return (
    <section>
      <LevelContext value={level + 1}>{children}</LevelContext>
    </section>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  const level = Math.min(use(LevelContext), 6);
  const Tag = \`h\${level}\` as "h1";
  return <Tag>{children}</Tag>;
}

// <Heading> becomes h1, h2, h3… depending on how many Sections wrap it.`,
      explanation: "Each `Section` reads the level from the nearest provider above it and provides `level + 1` to its children. Context values can therefore depend on context values: the nearest-provider rule composes naturally, and accessible heading hierarchies follow the component structure automatically.",
    },
  ],

  visualization: {
    id: "react-context",
    caption: "Change the provider's value and watch it propagate to consumers at different depths, skipping components that don't read the context. Toggle between an inline object and a memoised value to see how identity decides whether consumers re-render.",
  },

  internals: `### Provider stack

During the render phase React maintains, for each context, a stack of values (\`pushProvider\` when it begins a provider fiber, \`popProvider\` when it completes it). \`readContext\` returns the current top, so lookup is O(1) and needs no tree walk at read time.

### Dependency tracking and propagation

When a component reads a context, React records the context in that fiber's **dependencies list**. When a provider's value changes (\`!Object.is(old, new)\`), React propagates the change: it scans the provider's subtree for fibers whose dependency list includes this context and marks them (and their ancestor path) as needing work. This is why consumers update **even if an intermediate component is wrapped in \`memo\`** and bailed out.

Since React 19, propagation is lazier: React defers scanning until it would otherwise bail out of a subtree, so unchanged regions are handled cheaply. The observable rule is unchanged: every component that reads the context re-renders when its value changes identity.

### No selectors

\`useContext\` subscribes to the **whole value**. There is no built-in way to subscribe to \`value.user.name\` only. Granularity comes from splitting contexts, from memoising child output, or from external stores whose \`useSyncExternalStore\`-based hooks accept selectors.`,

  mistakes: [
    {
      title: "Passing a new object to value on every render",
      explanation: "An inline object or function in `value` changes identity every time the provider re-renders, so every consumer re-renders too. Memoise the value (or rely on the React Compiler).",
      wrong: {
        language: "tsx",
        code: `function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  return <CartContext value={{ items, add: (i) => setItems((p) => [...p, i]) }}>{children}</CartContext>;
}`,
      },
      right: {
        language: "tsx",
        code: `function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const add = useCallback((i) => setItems((p) => [...p, i]), []);
  const value = useMemo(() => ({ items, add }), [items, add]);
  return <CartContext value={value}>{children}</CartContext>;
}`,
      },
    },
    {
      title: "Consuming context above (or outside) its provider",
      explanation: "`useContext` looks *up* the tree. A component that renders the provider cannot read the value it provides; it gets the default (or an outer provider). Move the consumer into a child component.",
      wrong: {
        language: "tsx",
        code: `function App() {
  const theme = useContext(ThemeContext); // "light": default, provider is below
  return <ThemeContext value="dark"><Page theme={theme} /></ThemeContext>;
}`,
      },
      right: {
        language: "tsx",
        code: `function App() {
  return <ThemeContext value="dark"><Page /></ThemeContext>;
}
function Page() {
  const theme = useContext(ThemeContext); // "dark"
  return <main className={theme} />;
}`,
      },
    },
    {
      title: "Expecting the default value when the provider passes undefined",
      explanation: "The default is used only when no provider exists above. `<Ctx value={undefined}>` provides `undefined`. Make sure providers always pass a real value.",
    },
    {
      title: "Using one giant AppContext for everything",
      explanation: "Putting theme, user, cart and notifications in one value means a new notification re-renders every component that only needed the theme. Split contexts by concern and update frequency.",
    },
  ],

  bestPractices: [
    "Export a provider component and a custom hook (`useTheme`) instead of the raw context object.",
    "Use a `null` default and throw a descriptive error from the hook when the provider is missing.",
    "Memoise object and function values passed to a provider.",
    "Split contexts by concern and update frequency; put `dispatch` in its own context.",
    "Prefer props or composition for shallow trees, and a selector-based store for large, fast-changing global state.",
    "Use `<Ctx value>` in React 19 code; keep `.Provider` only for codebases still on React 18.",
  ],

  interview: [
    {
      question: "How does React decide which value a `useContext` call returns?",
      answer: "It returns the value of the nearest provider for that context above the calling component in the tree. Internally React keeps a stack of values per context during render. If there is no provider above, it returns the default value passed to `createContext`.",
      level: "beginner",
    },
    {
      question: "When a context value changes, which components re-render?",
      answer: "Every component below the provider that reads that context (via `useContext` or `use`) re-renders, even if an ancestor is memoised. Components that don't read it are unaffected by the context change itself, though they may re-render for normal parent-render reasons. The change is detected with `Object.is`, so a new object with the same contents still counts as a change.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `useContext` and `use` in React 19?",
      answer: "Both read the nearest provider's value. `useContext` is a hook and must be called unconditionally at the top level. `use` is not bound by that rule: it can be called inside conditions and loops during render. `use` can also read a promise, suspending until it resolves.",
      level: "intermediate",
    },
    {
      question: "Is Context a state-management solution? How would you avoid performance issues?",
      answer: "Context is a transport mechanism: it delivers a value to a subtree; the state itself still lives in `useState`/`useReducer` in a provider. Because consumers subscribe to the whole value, frequent updates re-render all of them. Mitigations: memoise values, split contexts by concern, separate state and dispatch, memoise expensive children, or use a store with selector subscriptions (Zustand, Redux) for high-frequency global state.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-context",
      title: "Resolve the nearest provider",
      difficulty: "easy",
      language: "javascript",
      prompt: "A path from the root to a component is given as an array of nodes. Provider nodes look like `{ provides: \"theme\", value: \"dark\" }`; other nodes are `{ name: \"Page\" }`. Write `readContext(path, contextName, defaultValue)` returning the value of the **nearest** (last) provider for `contextName` on the path, or `defaultValue` if none.",
      requirements: ["Ignore providers for other contexts", "Nearest provider wins", "Fall back to the default value"],
      starter: `function readContext(path, contextName, defaultValue) {
  const first = path.find((node) => node.provides === contextName);
  return first ? first.value : defaultValue;
}
`,
      hints: [
        "The nearest provider is the *last* matching node on the path.",
        "Loop from the end of the array, or use `findLast`.",
      ],
      tests: [
        {
          description: "nested providers: nearest wins",
          call: `readContext([{ provides: "theme", value: "light" }, { name: "Layout" }, { provides: "theme", value: "dark" }, { name: "Button" }], "theme", "system")`,
          expected: "dark",
        },
        { description: "no provider: default", call: `readContext([{ name: "App" }, { name: "Button" }], "theme", "system")`, expected: "system" },
        {
          description: "other contexts ignored",
          call: `readContext([{ provides: "theme", value: "dark" }, { provides: "locale", value: "fr" }], "theme", "light")`,
          expected: "dark",
        },
        {
          description: "provider with undefined is still a provider",
          call: `String(readContext([{ provides: "theme", value: undefined }], "theme", "light"))`,
          expected: "undefined",
          hidden: true,
        },
      ],
      solution: `function readContext(path, contextName, defaultValue) {
  for (let i = path.length - 1; i >= 0; i--) {
    if (path[i].provides === contextName) return path[i].value;
  }
  return defaultValue;
}`,
      explanation: "Searching from the component upward returns the closest provider, mirroring React's per-context stack. The hidden test shows a subtle rule: a provider that passes `undefined` still counts, so the default is not used.",
    },
    {
      kind: "code",
      id: "consumers-to-rerender",
      title: "Predict which consumers re-render",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given a list of components \`{ name, reads: string[] }\` under a provider and the provider's previous and next values for a context \`ctx\`, write \`toRerender(components, ctx, prev, next)\` that returns the names of components that must re-render **because of the context change**. If \`Object.is(prev, next)\` nothing re-renders; otherwise every component whose \`reads\` includes \`ctx\` does (memoisation does not matter).`,
      requirements: ["Use Object.is for the change check", "Only components reading the context", "Preserve input order"],
      starter: `function toRerender(components, ctx, prev, next) {
  return components.map((c) => c.name);
}
`,
      hints: [
        "First return `[]` when `Object.is(prev, next)`.",
        "Then `filter` by `c.reads.includes(ctx)` and `map` to names.",
      ],
      tests: [
        {
          description: "value changed",
          call: `toRerender([{ name: "Nav", reads: ["theme"] }, { name: "List", reads: [] }, { name: "Btn", reads: ["theme", "auth"] }], "theme", "light", "dark")`,
          expected: ["Nav", "Btn"],
        },
        {
          description: "same primitive: nothing",
          call: `toRerender([{ name: "Nav", reads: ["theme"] }], "theme", "dark", "dark")`,
          expected: [],
        },
        {
          description: "new object with same content still changes",
          call: `toRerender([{ name: "Profile", reads: ["auth"] }], "auth", { id: 1 }, { id: 1 })`,
          expected: ["Profile"],
          hidden: true,
        },
        {
          description: "NaN to NaN is not a change",
          call: `toRerender([{ name: "Chart", reads: ["scale"] }], "scale", NaN, NaN)`,
          expected: [],
          hidden: true,
        },
      ],
      solution: `function toRerender(components, ctx, prev, next) {
  if (Object.is(prev, next)) return [];
  return components.filter((c) => c.reads.includes(ctx)).map((c) => c.name);
}`,
      explanation: "React compares the provided value with `Object.is`, so two structurally equal objects count as a change and `NaN` → `NaN` does not. When it changes, React re-renders exactly the components that read the context, regardless of `memo` on their ancestors.",
    },
    {
      kind: "self-check",
      id: "locale-provider",
      title: "Build a LocaleProvider",
      difficulty: "medium",
      language: "tsx",
      prompt: "Write a `LocaleProvider` that stores the current locale (`\"en\" | \"fr\" | \"de\"`) and exposes `{ locale, setLocale, t }`, where `t(key)` looks up a string in a messages dictionary for the current locale. Add a `useLocale()` hook. Make sure consumers do not re-render when the provider's parent re-renders for unrelated reasons.",
      requirements: ["React 19 provider syntax", "Guarded custom hook", "Stable value identity"],
      hints: ["Use a `null` default and throw in the hook.", "Memoise `t` with `useCallback([locale])` and the value with `useMemo`."],
      checklist: [
        "Context created with `createContext<LocaleValue | null>(null)`",
        "Provider rendered as `<LocaleContext value={value}>`",
        "`value` is wrapped in `useMemo` with `[locale, t]` dependencies",
        "`useLocale` throws a descriptive error outside the provider",
        "`t` falls back to the key (or English) when a translation is missing",
      ],
      solution: `const messages = {
  en: { greeting: "Hello" },
  fr: { greeting: "Bonjour" },
  de: { greeting: "Hallo" },
} as const;
type Locale = keyof typeof messages;
type LocaleValue = { locale: Locale; setLocale: (l: Locale) => void; t: (key: string) => string };

const LocaleContext = createContext<LocaleValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>("en");
  const t = useCallback(
    (key: string) => (messages[locale] as Record<string, string>)[key] ?? key,
    [locale],
  );
  const value = useMemo(() => ({ locale, setLocale, t }), [locale, t]);
  return <LocaleContext value={value}>{children}</LocaleContext>;
}

export function useLocale() {
  const ctx = use(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside <LocaleProvider>");
  return ctx;
}`,
      explanation: "`setLocale` from `useState` is already stable; `t` changes only with `locale`; the memoised value therefore changes identity only when the locale changes, which is exactly when consumers need to re-render.",
    },
  ],

  quiz: [
    {
      id: "q-default",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `Label` render?",
      code: { language: "tsx", code: `const Ctx = createContext("default");\nfunction Label() { return <span>{useContext(Ctx)}</span>; }\nfunction App() { return <Label />; }` },
      options: ["default", "undefined", "An error: no provider", "An empty span"],
      answer: 0,
      explanation: "With no provider above, `useContext` returns the default value given to `createContext`.",
    },
    {
      id: "q-nearest",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What theme does `Button` receive?",
      code: { language: "tsx", code: `<ThemeContext value="dark">\n  <Sidebar>\n    <ThemeContext value="light">\n      <Button />\n    </ThemeContext>\n  </Sidebar>\n</ThemeContext>` },
      options: ["dark", "light", "Both, as an array", "The createContext default"],
      answer: 1,
      explanation: "The nearest provider above the consumer wins.",
    },
    {
      id: "q-inline-object",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every consumer of `UserContext` re-renders whenever `App` re-renders, even when `user` is unchanged. Why?",
      code: { language: "tsx", code: `function App() {\n  const [user, setUser] = useState(null);\n  const [tick, setTick] = useState(0);\n  return <UserContext value={{ user, setUser }}><Main /></UserContext>;\n}` },
      options: [
        "Context always re-renders all consumers on every render",
        "The object literal is a new reference each render, so `Object.is` reports a change",
        "`setUser` is unstable",
        "`Main` is not wrapped in `memo`",
      ],
      answer: 1,
      optionNotes: ["Consumers re-render only when the value identity changes.", null, "`setState` functions are stable.", "Memo on `Main` would not stop consumers; context changes bypass memo."],
      explanation: "Wrap the value in `useMemo(() => ({ user, setUser }), [user])`.",
    },
    {
      id: "q-use-conditional",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In React 19, `use(SomeContext)` may be called inside an `if` block, while `useContext(SomeContext)` may not.",
      answer: true,
      explanation: "`use` is exempt from the \"top level only\" rule (it must still be called during render of a component or hook). `useContext` is a regular hook.",
    },
    {
      id: "q-memo-bypass",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "If a component between the provider and a consumer is wrapped in `memo` and its props are unchanged, the consumer will not see a new context value.",
      answer: false,
      explanation: "Context propagation marks consuming fibers directly, so consumers re-render even when intermediate components bail out.",
    },
    {
      id: "q-when-not",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "In which situations is Context usually **not** the best first choice? (Select all that apply)",
      options: [
        "Passing a value one level down to a direct child",
        "Providing the current theme to the whole app",
        "Sharing the mouse position (updated ~60 times per second) with hundreds of components",
        "Avoiding drilling through layout components that could accept `children`",
      ],
      answers: [0, 2, 3],
      optionNotes: ["Just pass a prop.", "A theme is a textbook context use case.", "Every consumer would re-render on each update; use local state or a selector store.", "Composition solves this without context."],
      explanation: "Context shines for rarely-changing values needed at many depths. For shallow passing use props; for layout drilling use composition; for high-frequency shared state use a store with selectors.",
    },
  ],

  recap: [
    "`createContext(default)` creates a context; `<Ctx value>` (React 19) or `<Ctx.Provider value>` provides it.",
    "`useContext(Ctx)` or `use(Ctx)` reads the nearest provider's value; `use` may be called conditionally.",
    "The default is used only when no provider exists above, not when a provider passes `undefined`.",
    "Consumers re-render when the value changes by `Object.is`, bypassing memoised ancestors.",
    "Memoise provider values, split contexts, and keep `dispatch` in its own context.",
    "Context transports values; it is not a replacement for a selector-based store for high-frequency global state.",
  ],

  flashcards: [
    { id: "fc-provider19", kind: "syntax", front: "React 19 provider syntax?", back: "`<ThemeContext value={theme}>…</ThemeContext>` (previously `<ThemeContext.Provider value>`)." },
    { id: "fc-default", kind: "concept", front: "When is a context's default value used?", back: "Only when no matching provider exists above the consumer." },
    { id: "fc-rerender", kind: "interview", front: "What triggers context consumers to re-render?", back: "The provider's `value` changing by `Object.is`. A new object literal each render counts as a change." },
    { id: "fc-use", kind: "definition", front: "`use(Context)`", back: "React 19 API that reads a context (or promise) and, unlike hooks, may be called conditionally during render." },
    { id: "fc-split", kind: "mistake", front: "One AppContext holding theme, user and notifications. Problem?", back: "Any change re-renders every consumer. Split contexts by concern and update frequency." },
  ],

  references: [
    { label: "react.dev: Passing data deeply with context", url: "https://react.dev/learn/passing-data-deeply-with-context" },
    { label: "react.dev: useContext", url: "https://react.dev/reference/react/useContext" },
    { label: "react.dev: use", url: "https://react.dev/reference/react/use" },
    { label: "react.dev: Scaling up with reducer and context", url: "https://react.dev/learn/scaling-up-with-reducer-and-context" },
    { label: "React 19 release: <Context> as a provider", url: "https://react.dev/blog/2024/12/05/react-19#context-as-a-provider" },
  ],
};

export default contextApi;
