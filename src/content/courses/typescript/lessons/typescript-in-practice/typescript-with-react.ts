import type { Lesson } from "@/types/content";

const typescriptWithReact: Lesson = {
  slug: "typescript-with-react",
  title: "TypeScript with React 19: Props, Hooks, Events and Generic Components",
  level: "advanced",
  minutes: 45,
  summary: "Type React 19 components the modern way: props and children, hook inference, reducers with discriminated unions, refs as props, events, context and generic components.",
  objectives: [
    "Type component props, children and DOM-prop pass-through without `React.FC`",
    "Let hooks infer types, and supply generics where inference cannot (`useState`, `useRef`)",
    "Model component state with discriminated unions and exhaustive reducers",
    "Type events, refs as props (React 19), context and generic components",
  ],
  keyConcepts: ["Props types", "ReactNode", "ComponentProps", "useState inference", "useReducer + discriminated unions", "useRef(null)", "ref as a prop", "Event types", "Typed context", "Generic components"],

  what: `In a React + TypeScript project, components are ordinary functions whose **first parameter is the props object**, so typing a component means typing that parameter. Hooks are generic functions (\`useState<T>\`, \`useRef<T>\`, \`createContext<T>\`) whose type arguments are usually **inferred** from initial values. JSX elements are checked against each component's props type, and intrinsic elements like \`<button>\` are checked against React's DOM typings (\`@types/react\`), including every event handler.

React 19's type definitions (\`@types/react\` 19) changed several patterns you will still see in older tutorials: \`ref\` is now a regular prop for function components (no \`forwardRef\` needed), \`useRef\` requires an initial argument, and the global \`JSX\` namespace was replaced by \`React.JSX\`.`,

  why: `UI code is where data from many places meets: API responses, form input, context, URL parameters. Without types, a renamed prop, a missing callback or an impossible state combination (\`isLoading: true\` *and* \`error\` set) only shows up when a user clicks the right thing.

TypeScript gives React teams:

- **Safe refactors** of props across hundreds of components.
- **Impossible states made unrepresentable** with discriminated unions for loading/error/success.
- **Autocomplete for DOM props and events**, including the correct \`event.target\` type.
- **Reusable typed building blocks** (generic tables, selects, form fields) that adapt to the data you pass in.`,

  how: `JSX is syntactic sugar: \`<Button variant="primary">Save</Button>\` compiles to \`jsx(Button, { variant: "primary", children: "Save" })\`. The checker therefore treats JSX as a function call:

1. For a **function component**, the props type of its first parameter is the expected type of the attributes object. Missing required props, unknown props (excess property checking) and wrong types are errors.
2. \`children\` is just a prop. Content between the tags must be assignable to whatever the component declares, usually \`React.ReactNode\`.
3. For **intrinsic elements** (\`div\`, \`button\`), the attribute types come from \`React.JSX.IntrinsicElements\`, which maps each tag to its props (\`ButtonHTMLAttributes<HTMLButtonElement>\` etc.).
4. For **generic components**, TypeScript infers the type parameter from the attributes, exactly like inferring a generic function's type argument from its arguments.

All of this is erased at build time (Vite, Next.js and other bundlers strip the types), so runtime behaviour is unchanged.`,

  subtopics: [
    {
      title: "Typing props and children (and why React.FC is optional)",
      body: `Declare props with a \`type\` or \`interface\` and annotate the destructured parameter. Use \`React.ReactNode\` for anything renderable (elements, strings, numbers, arrays, \`null\`).

\`\`\`tsx
type CardProps = {
  title: string;
  footer?: React.ReactNode;   // optional slot
  children: React.ReactNode;  // required content
};

export function Card({ title, footer, children }: CardProps) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
      {footer}
    </section>
  );
}
\`\`\`

\`React.FC<Props>\` still works, but since React 18's types it no longer adds \`children\` implicitly, and a plain function declaration gives the same checking with less ceremony, supports generics and default values naturally. Let the return type be inferred (\`React.JSX.Element\`); annotate it only for public library APIs.`,
    },
    {
      title: "Passing through DOM props with ComponentProps",
      body: `Wrapper components should accept every prop of the element they render. \`React.ComponentProps<"button">\` gives you all props of \`<button>\` (including \`ref\` in React 19); \`ComponentPropsWithoutRef<"button">\` excludes it. Combine with \`Omit\` to replace a prop's type.

\`\`\`tsx
type ButtonProps = React.ComponentProps<"button"> & {
  variant?: "primary" | "ghost";
};

export function Button({ variant = "primary", className, ...rest }: ButtonProps) {
  return <button className={\`btn btn-\${variant} \${className ?? ""}\`} {...rest} />;
}

<Button type="submit" disabled onClick={(e) => e.currentTarget.blur()}>Save</Button>;
\`\`\`

\`React.ComponentProps<typeof Card>\` also works on your own components, handy for reusing another component's prop types without exporting them.`,
    },
    {
      title: "Hooks: inference first, generics when needed",
      body: `- \`useState(0)\` infers \`number\`. Provide a generic when the initial value does not describe all possible values: \`useState<User | null>(null)\`, \`useState<string[]>([])\` (an empty array would otherwise be \`never[]\`).
- \`useReducer(reducer, initialState)\` infers state and action types from a typed reducer function. Do not pass explicit type arguments: their shape changed in React 19's types.
- \`useRef\`: React 19 requires an argument. \`useRef<HTMLInputElement>(null)\` returns \`RefObject<HTMLInputElement | null>\`, used for DOM refs. \`useRef(0)\` gives a mutable box for values that should not trigger re-renders. All ref objects are mutable now (\`MutableRefObject\` is deprecated).
- \`useMemo\` / \`useCallback\` infer from the returned value or the function; annotate callback parameters.`,
      code: {
        language: "tsx",
        code: `const [user, setUser] = useState<User | null>(null);
const [tags, setTags] = useState<string[]>([]);
const inputRef = useRef<HTMLInputElement>(null); // RefObject<HTMLInputElement | null>
const renders = useRef(0);                       // RefObject<number>

useEffect(() => {
  inputRef.current?.focus(); // current may be null before mount
  renders.current += 1;
});`,
      },
    },
    {
      title: "Event handler types",
      body: `React wraps native events in synthetic events typed as \`React.ChangeEvent<T>\`, \`React.MouseEvent<T>\`, \`React.KeyboardEvent<T>\`, \`React.FormEvent<T>\`, where \`T\` is the element the handler is attached to. Inline handlers get these types for free (contextual typing); you only write them when extracting a handler.

Use \`event.currentTarget\` (typed as \`T\`, the element with the listener) rather than \`event.target\` (typed as \`EventTarget\`, because it may be a nested child).

\`\`\`tsx
function onChange(event: React.ChangeEvent<HTMLInputElement>) {
  setQuery(event.currentTarget.value);
}

function onSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const email = data.get("email"); // FormDataEntryValue | null: validate it!
}
\`\`\`

With React 19 Actions (\`<form action={fn}>\`) the action receives a \`FormData\` directly: \`async function save(formData: FormData) { ... }\`.`,
    },
    {
      title: "Refs as props in React 19",
      body: `Before React 19, passing a ref into a function component required \`forwardRef\` and awkward generic types. In React 19, \`ref\` is an ordinary prop for function components; type it with \`React.Ref<T>\` or simply include it via \`ComponentProps<"input">\`:

\`\`\`tsx
type TextFieldProps = React.ComponentProps<"input"> & { label: string };

export function TextField({ label, ref, ...rest }: TextFieldProps) {
  return (
    <label>
      {label}
      <input ref={ref} {...rest} />
    </label>
  );
}

// parent
const emailRef = useRef<HTMLInputElement>(null);
<TextField label="Email" ref={emailRef} type="email" />;
\`\`\`

\`forwardRef\` still works but is no longer needed and is expected to be deprecated.`,
    },
    {
      title: "Typed context and generic components",
      body: `For context, include \`null\` (or \`undefined\`) in the type for the "no provider" case and expose a custom hook that throws a clear error, so consumers get a non-null value:

\`\`\`tsx
type Auth = { user: User; logout: () => void };
const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const value = use(AuthContext);            // React 19: use() or useContext()
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
// React 19: <AuthContext value={auth}>...</AuthContext> replaces <AuthContext.Provider>
\`\`\`

**Generic components** declare a type parameter like generic functions. In \`.tsx\` files an arrow function needs \`<T,>\` (trailing comma) so the parser does not read \`<T>\` as JSX; function declarations avoid the issue:

\`\`\`tsx
type ListProps<T> = { items: T[]; getKey: (item: T) => string; render: (item: T) => React.ReactNode };

export function List<T>({ items, getKey, render }: ListProps<T>) {
  return <ul>{items.map((item) => <li key={getKey(item)}>{render(item)}</li>)}</ul>;
}

<List items={users} getKey={(u) => u.id} render={(u) => u.name} />; // T inferred as User
\`\`\``,
    },
  ],

  syntax: {
    body: "A compact reference of the React 19 typing patterns used in this lesson.",
    code: {
      language: "tsx",
      code: `type Props = { title: string; children?: React.ReactNode; onSelect?: (id: string) => void };
function Panel({ title, children, onSelect }: Props) { /* ... */ return null; }

type InputProps = React.ComponentProps<"input">;               // all <input> props incl. ref
type BtnProps = Omit<React.ComponentProps<"button">, "type"> & { kind: "submit" | "button" };

const [value, setValue] = useState<string | null>(null);
const ref = useRef<HTMLDivElement>(null);
const [state, dispatch] = useReducer(reducer, initialState);   // types inferred from reducer

const onChange = (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.currentTarget.value);

const Ctx = createContext<Theme | null>(null);
function Select<T>(props: { options: T[]; value: T; onChange: (v: T) => void }) { return null; }`,
    },
  },

  examples: [
    {
      id: "fetch-state-reducer",
      title: "A data-fetching reducer with impossible states removed",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type User = { id: string; name: string };

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: User[] }
  | { status: "error"; message: string };

type Action =
  | { type: "fetch" }
  | { type: "resolved"; data: User[] }
  | { type: "rejected"; message: string };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "fetch":
      return { status: "loading" };
    case "resolved":
      return { status: "success", data: action.data };
    case "rejected":
      return { status: "error", message: action.message };
    default: {
      const unreachable: never = action;
      return unreachable;
    }
  }
}

// The same function React's useReducer would call:
let state: State = { status: "idle" };
state = reducer(state, { type: "fetch" });
console.log(state);
state = reducer(state, { type: "resolved", data: [{ id: "u1", name: "Ada" }] });
console.log(state);

function render(s: State): string {
  switch (s.status) {
    case "idle": return "Press load";
    case "loading": return "Loading…";
    case "success": return s.data.map((u) => u.name).join(", "); // data only exists here
    case "error": return "Error: " + s.message;
  }
}
console.log(render(state));`,
      expectedOutput: `{ status: 'loading' }
{ status: 'success', data: [ { id: 'u1', name: 'Ada' } ] }
Ada`,
      explanation: "With separate `isLoading`, `error` and `data` fields, a component can end up loading *and* errored. A discriminated union makes each state carry exactly the data it needs; inside `case \"success\"` TypeScript knows `s.data` exists. The `never` default makes adding a new action a compile error until it is handled. In a component, `const [state, dispatch] = useReducer(reducer, { status: \"idle\" })` infers both types from this reducer.",
    },
    {
      id: "generic-sort",
      title: "The logic behind a generic, typed table",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Column<T> = {
  key: keyof T & string;
  header: string;
  format?: (value: T[keyof T]) => string;
};

function sortRows<T>(rows: readonly T[], key: keyof T, direction: "asc" | "desc"): T[] {
  const factor = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (x === y) return 0;
    return (x < y ? -1 : 1) * factor;
  });
}

function toCells<T>(rows: readonly T[], columns: Column<T>[]): string[][] {
  return rows.map((row) =>
    columns.map((col) => (col.format ? col.format(row[col.key]) : String(row[col.key]))),
  );
}

type Product = { name: string; price: number; stock: number };
const products: Product[] = [
  { name: "Mouse", price: 25, stock: 3 },
  { name: "Desk", price: 300, stock: 0 },
  { name: "Lamp", price: 40, stock: 12 },
];

const columns: Column<Product>[] = [
  { key: "name", header: "Product" },
  { key: "price", header: "Price", format: (v) => "$" + v },
];

console.log(columns.map((c) => c.header));
console.log(toCells(sortRows(products, "price", "desc"), columns));`,
      expectedOutput: `[ 'Product', 'Price' ]
[ [ 'Desk', '$300' ], [ 'Lamp', '$40' ], [ 'Mouse', '$25' ] ]`,
      explanation: "A `<DataTable<T>>` component is mostly this logic plus JSX. Because `key` is `keyof T`, a typo such as `{ key: \"prize\" }` is a compile error, and the whole column definition adapts to whatever row type is passed. In the component you would write `function DataTable<T>({ rows, columns }: { rows: T[]; columns: Column<T>[] })` and TypeScript infers `T` from `rows`.",
    },
    {
      id: "typed-button-component",
      title: "A design-system Button with DOM pass-through and a ref prop",
      level: "advanced",
      language: "tsx",
      filename: "src/components/Button.tsx",
      code: `import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "danger";

type ButtonProps = Omit<ComponentProps<"button">, "children"> & {
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
  children: ReactNode;
};

const classes: Record<Variant, string> = {
  primary: "bg-blue-600 text-white",
  secondary: "bg-gray-100 text-gray-900",
  danger: "bg-red-600 text-white",
};

export function Button({
  variant = "primary",
  loading = false,
  icon,
  children,
  disabled,
  className = "",
  ref,                // React 19: ref is a normal prop
  ...rest
}: ButtonProps) {
  return (
    <button
      ref={ref}
      className={\`\${classes[variant]} \${className}\`}
      disabled={disabled || loading}
      aria-busy={loading}
      {...rest}
    >
      {loading ? "…" : icon}
      {children}
    </button>
  );
}

// Usage: every native prop and event is typed.
// <Button type="submit" onClick={(e) => console.log(e.currentTarget.form)}>Save</Button>
// <Button variant="danger" ref={deleteRef}>Delete</Button>
// <Button variant="link">x</Button>  // error TS2322: Type '"link"' is not assignable to type 'Variant | undefined'.`,
      explanation: "`ComponentProps<\"button\">` brings in `onClick`, `type`, `form`, aria attributes and, in React 19, `ref`, so consumers can use the component like a native button. `Record<Variant, string>` guarantees every variant has a class: adding `\"warning\"` to the union is an error until `classes` is updated. `import type` keeps the import erasable.",
    },
    {
      id: "context-and-form",
      title: "Real-world: typed auth context and a validated form action",
      level: "real-world",
      language: "tsx",
      filename: "src/auth/AuthProvider.tsx",
      code: `import { createContext, use, useState, type ReactNode } from "react";

export type User = { id: string; email: string; role: "admin" | "member" };

type AuthValue = {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  async function login(email: string, password: string) {
    const res = await fetch("/api/login", { method: "POST", body: JSON.stringify({ email, password }) });
    if (!res.ok) throw new Error("Invalid credentials");
    setUser(parseUser(await res.json())); // validate, do not trust res.json(): any
  }

  return <AuthContext value={{ user, login, logout: () => setUser(null) }}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const value = use(AuthContext);
  if (value === null) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}

// src/auth/LoginForm.tsx: React 19 form action receives FormData
export function LoginForm() {
  const { login } = useAuth();
  async function action(formData: FormData) {
    const email = formData.get("email");
    const password = formData.get("password");
    if (typeof email !== "string" || typeof password !== "string") return; // File | string | null
    await login(email, password);
  }
  return (
    <form action={action}>
      <input name="email" type="email" required />
      <input name="password" type="password" required />
      <button type="submit">Sign in</button>
    </form>
  );
}

declare function parseUser(data: unknown): User;`,
      explanation: "The context type includes `null` so a missing provider is a real, handled case; `useAuth` converts it into a clear error and returns a non-null `AuthValue` to every consumer. `FormData.get` returns `FormDataEntryValue | null` (`string | File | null`), so the action narrows with `typeof` before use. React 19 lets you render `<AuthContext value={...}>` directly and read it with `use()`.",
    },
  ],

  visualization: {
    id: "react-props-flow",
    caption: "Props flow down from parent to child. In TypeScript, each arrow is a checked function call: the parent's JSX attributes must match the child's props type, which is why renaming a prop surfaces every caller.",
  },

  internals: `### How JSX is type-checked

- The compiler setting \`jsx: "react-jsx"\` (or \`preserve\` for Next.js, which hands JSX to its own compiler) controls *emit*. For checking, TypeScript looks up \`React.JSX\` via the \`jsxImportSource\` (\`react\` by default): \`JSX.IntrinsicElements\` for lowercase tags, \`JSX.Element\` for the result type, \`JSX.ElementChildrenAttribute\` to know that children map to the \`children\` prop.
- For a component \`<Comp a={1} />\`, the checker resolves \`Comp\`'s call signature(s), infers type parameters from the attributes object (generic components), then checks the attributes object as a **fresh object literal**, so unknown attributes are excess-property errors. Hyphenated attributes like \`data-testid\` are exempt.
- Since TypeScript 5.1, components may return any \`ReactNode\` (strings, arrays, \`null\`, async server components in React 19), because the check uses \`JSX.ElementType\` instead of requiring \`JSX.Element\`.

### What React 19's types changed

\`@types/react\` 19 removed the global \`JSX\` namespace (use \`React.JSX\`), made \`useRef\` require an argument and return \`RefObject<T>\` with a mutable \`current\`, typed \`ref\` as a normal prop on function components, removed \`propTypes\`/\`defaultProps\` checks for function components, and changed \`ReactElement\`'s default props type from \`any\` to \`unknown\`. Codemods (\`npx types-react-codemod preset-19\`) automate most migrations.`,

  mistakes: [
    {
      title: "Initialising state with a value that is too narrow",
      explanation: "`useState([])` infers `never[]` and `useState(null)` infers `null`, so later updates fail to type-check (or people reach for `any`). Provide the full type as a generic.",
      wrong: { language: "tsx", code: `const [items, setItems] = useState([]);   // never[]\nsetItems([{ id: 1 }]); // error` },
      right: { language: "tsx", code: `const [items, setItems] = useState<Item[]>([]);\nconst [user, setUser] = useState<User | null>(null);` },
    },
    {
      title: "Using event.target instead of event.currentTarget",
      explanation: "`event.target` is the element that *dispatched* the event (possibly a nested child) and is typed `EventTarget`, so `.value` does not exist on it. `currentTarget` is the element the handler is attached to and has the precise type.",
      wrong: { language: "tsx", code: `<input onChange={(e) => setName((e.target as any).value)} />` },
      right: { language: "tsx", code: `<input onChange={(e) => setName(e.currentTarget.value)} />` },
    },
    {
      title: "Boolean-soup state instead of a discriminated union",
      explanation: "Independent flags allow impossible combinations and force every consumer to guess which fields are valid.",
      wrong: { language: "tsx", code: `const [loading, setLoading] = useState(false);\nconst [error, setError] = useState<string | null>(null);\nconst [data, setData] = useState<User[] | null>(null);` },
      right: { language: "tsx", code: `type State =\n  | { status: "loading" }\n  | { status: "error"; message: string }\n  | { status: "success"; data: User[] };\nconst [state, setState] = useState<State>({ status: "loading" });` },
    },
    {
      title: "Non-null asserting context",
      explanation: "`useContext(Ctx)!` hides a missing provider until runtime, where it crashes with an unhelpful message. Use a custom hook that checks and throws a descriptive error.",
    },
    {
      title: "Trusting API data in components",
      explanation: "`const data: Product[] = await res.json()` compiles but validates nothing. Validate at the fetch layer (Zod/Valibot or a hand-written guard) so components receive data matching their types.",
    },
  ],

  bestPractices: [
    "Type props with a `type`/`interface` on the parameter; skip `React.FC` and let return types be inferred.",
    "Wrap native elements with `ComponentProps<\"tag\">` (plus `Omit` when overriding) so consumers keep every DOM prop, including `ref` in React 19.",
    "Model async and multi-step UI state as discriminated unions and handle them with exhaustive switches.",
    "Give `useState` an explicit generic when the initial value is `null`, `undefined` or an empty array; let everything else infer.",
    "Expose context through a custom hook that throws when the provider is missing.",
    "Validate external data before it reaches components; keep components free of `any` and `as` casts.",
  ],

  interview: [
    {
      question: "Should you use React.FC to type components?",
      answer: "It is optional. Since React 18's types, `React.FC` no longer adds `children` implicitly, and it does not work well with generic components. Most teams type props directly on the function parameter, which gives identical checking, allows generics and default parameter values, and lets the return type be inferred.",
      level: "intermediate",
    },
    {
      question: "How do you type a component that wraps a native button and accepts all its props?",
      answer: "Extend `React.ComponentProps<\"button\">` (or `ComponentPropsWithoutRef` if you do not want `ref`), intersect it with your own props, use `Omit` to replace conflicting props, destructure your props and spread `...rest` onto the `<button>`. In React 19, `ref` is included and can be passed straight through.",
      level: "intermediate",
    },
    {
      question: "Why model component state as a discriminated union?",
      answer: "It makes impossible states unrepresentable: each variant (`loading`, `error`, `success`) carries exactly its own data, TypeScript narrows on the discriminant so `data` is only accessible in the success branch, and an exhaustive `never` check forces every consumer and reducer to handle new variants.",
      level: "advanced",
    },
    {
      question: "What changed about refs in React 19 for TypeScript users?",
      answer: "`ref` is a regular prop on function components, so `forwardRef` is unnecessary: type it via `ComponentProps<\"input\">` or `React.Ref<T>`. `useRef` now requires an argument; `useRef<HTMLInputElement>(null)` returns `RefObject<HTMLInputElement | null>`, and all ref objects are mutable, replacing `MutableRefObject`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cart-reducer",
      title: "An exhaustive shopping-cart reducer",
      difficulty: "medium",
      language: "typescript",
      prompt: `Implement \`cartReducer(state: CartState, action: CartAction): CartState\` for a \`useReducer\`-based cart. It must be pure (never mutate \`state\`).

\`\`\`ts
type CartItem = { id: string; price: number; qty: number };
type CartState = { items: CartItem[] };
type CartAction =
  | { type: "add"; item: { id: string; price: number } }  // add qty 1, or increment if present
  | { type: "remove"; id: string }                         // remove the line
  | { type: "setQty"; id: string; qty: number }            // qty <= 0 removes the line
  | { type: "clear" };
\`\`\`

Also write \`cartTotal(state: CartState): number\` returning the sum of \`price * qty\`.`,
      requirements: ["Handle every action type with an exhaustive switch", "Return new arrays/objects instead of mutating", "`setQty` with qty <= 0 removes the item", "Unknown ids in remove/setQty leave the cart unchanged"],
      input: `cartTotal(cartReducer({ items: [] }, { type: "add", item: { id: "a", price: 5 } }))`,
      expectedOutput: "5",
      starter: `type CartItem = { id: string; price: number; qty: number };
type CartState = { items: CartItem[] };
type CartAction =
  | { type: "add"; item: { id: string; price: number } }
  | { type: "remove"; id: string }
  | { type: "setQty"; id: string; qty: number }
  | { type: "clear" };

function cartReducer(state: CartState, action: CartAction): CartState {
  return state;
}

function cartTotal(state: CartState): number {
  return 0;
}
`,
      hints: [
        "Use `switch (action.type)`; inside each case TypeScript narrows `action` to that variant.",
        "For `add`, check `state.items.some((i) => i.id === action.item.id)` and use `map` to increment, or spread a new item onto the array.",
        "For `setQty`, use `map` then `filter((i) => i.qty > 0)`. Finish with `default: { const never: never = action; return never; }`.",
      ],
      tests: [
        { description: "adding a new item", call: `cartReducer({ items: [] }, { type: "add", item: { id: "a", price: 5 } })`, expected: { items: [{ id: "a", price: 5, qty: 1 }] } },
        { description: "adding an existing item increments qty", call: `cartReducer({ items: [{ id: "a", price: 5, qty: 1 }] }, { type: "add", item: { id: "a", price: 5 } }).items[0].qty`, expected: 2 },
        { description: "setQty 0 removes the line", call: `cartReducer({ items: [{ id: "a", price: 5, qty: 3 }] }, { type: "setQty", id: "a", qty: 0 })`, expected: { items: [] } },
        { description: "total", call: `cartTotal({ items: [{ id: "a", price: 5, qty: 2 }, { id: "b", price: 1.5, qty: 4 }] })`, expected: 16 },
        { description: "remove and clear", call: `[cartReducer({ items: [{ id: "a", price: 1, qty: 1 }, { id: "b", price: 2, qty: 1 }] }, { type: "remove", id: "a" }).items.length, cartReducer({ items: [{ id: "a", price: 1, qty: 1 }] }, { type: "clear" }).items.length]`, expected: [1, 0], hidden: true },
        { description: "does not mutate state", call: `(() => { const s = { items: [{ id: "a", price: 5, qty: 1 }] }; cartReducer(s, { type: "add", item: { id: "a", price: 5 } }); cartReducer(s, { type: "setQty", id: "a", qty: 9 }); return s.items[0].qty; })()`, expected: 1, hidden: true },
        { description: "setQty for unknown id changes nothing", call: `cartReducer({ items: [{ id: "a", price: 5, qty: 1 }] }, { type: "setQty", id: "zzz", qty: 4 })`, expected: { items: [{ id: "a", price: 5, qty: 1 }] }, hidden: true },
      ],
      solution: `type CartItem = { id: string; price: number; qty: number };
type CartState = { items: CartItem[] };
type CartAction =
  | { type: "add"; item: { id: string; price: number } }
  | { type: "remove"; id: string }
  | { type: "setQty"; id: string; qty: number }
  | { type: "clear" };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "add": {
      const exists = state.items.some((i) => i.id === action.item.id);
      return {
        items: exists
          ? state.items.map((i) => (i.id === action.item.id ? { ...i, qty: i.qty + 1 } : i))
          : [...state.items, { ...action.item, qty: 1 }],
      };
    }
    case "remove":
      return { items: state.items.filter((i) => i.id !== action.id) };
    case "setQty":
      return {
        items: state.items
          .map((i) => (i.id === action.id ? { ...i, qty: action.qty } : i))
          .filter((i) => i.qty > 0),
      };
    case "clear":
      return { items: [] };
    default: {
      const unreachable: never = action;
      return unreachable;
    }
  }
}

function cartTotal(state: CartState): number {
  return state.items.reduce((sum, i) => sum + i.price * i.qty, 0);
}`,
      explanation: "Each `case` narrows `action`, so `action.item` is only accessible in `add` and `action.qty` only in `setQty`. Returning new objects keeps React's reference-equality change detection working. The `never` assignment in `default` means adding, say, `{ type: \"applyCoupon\" }` to `CartAction` immediately breaks compilation until the reducer handles it.",
    },
    {
      kind: "self-check",
      id: "typed-select",
      title: "Build a generic, accessible Select component",
      difficulty: "hard",
      language: "tsx",
      prompt: "Write a React 19 component `Select<T>` that renders a native `<select>` for an array of options of any type `T`. It takes `options: T[]`, `value: T`, `onChange: (value: T) => void`, `getLabel: (option: T) => string`, `getKey: (option: T) => string`, plus every other native `<select>` prop except `value`, `onChange` and `children`. Show a usage with `type Country = { code: string; name: string }`.",
      requirements: ["Generic over the option type", "Pass-through of native props via ComponentProps", "Correctly typed change handler", "No `any` and no casts of the option type"],
      hints: ["Start from `Omit<ComponentProps<\"select\">, \"value\" | \"onChange\" | \"children\">`.", "Use the option key as the `<option value>`; in the change handler find the option whose key equals `e.currentTarget.value`."],
      checklist: [
        "The component is declared as `function Select<T>(props: SelectProps<T>)` (or `<T,>` with an arrow function)",
        "Props type uses `Omit<ComponentProps<\"select\">, \"value\" | \"onChange\" | \"children\">` intersected with the generic props",
        "`onChange` handler uses `React.ChangeEvent<HTMLSelectElement>` / `e.currentTarget.value` and maps the key back to a `T`",
        "In usage, `onChange={(c) => setCountry(c)}` receives `c: Country` without annotation (inferred)",
        "Remaining native props (`name`, `disabled`, `aria-label`, `ref`) are spread onto `<select>`",
      ],
      solution: `import type { ChangeEvent, ComponentProps } from "react";

type SelectProps<T> = Omit<ComponentProps<"select">, "value" | "onChange" | "children"> & {
  options: T[];
  value: T;
  onChange: (value: T) => void;
  getLabel: (option: T) => string;
  getKey: (option: T) => string;
};

export function Select<T>({ options, value, onChange, getLabel, getKey, ...rest }: SelectProps<T>) {
  function handleChange(e: ChangeEvent<HTMLSelectElement>) {
    const next = options.find((o) => getKey(o) === e.currentTarget.value);
    if (next !== undefined) onChange(next);
  }
  return (
    <select value={getKey(value)} onChange={handleChange} {...rest}>
      {options.map((o) => (
        <option key={getKey(o)} value={getKey(o)}>{getLabel(o)}</option>
      ))}
    </select>
  );
}

// usage
type Country = { code: string; name: string };
const countries: Country[] = [{ code: "PT", name: "Portugal" }, { code: "JP", name: "Japan" }];

function CountryPicker() {
  const [country, setCountry] = useState(countries[0]!);
  return (
    <Select
      aria-label="Country"
      options={countries}
      value={country}
      onChange={setCountry}          // (value: Country) => void
      getLabel={(c) => c.name}
      getKey={(c) => c.code}
    />
  );
}`,
      explanation: "TypeScript infers `T = Country` from `options` and `value`, so every callback is typed without annotations. Native `<select>` values are always strings, which is why the component maps keys back to options instead of casting `e.currentTarget.value` to `T`. `Omit` prevents conflicting `value`/`onChange` types from the DOM props.",
    },
  ],

  quiz: [
    {
      id: "q-usestate-never",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "`const [tasks, setTasks] = useState([]);` then `setTasks([{ id: 1, title: \"x\" }])` is a type error. Why?",
      options: ["useState cannot hold arrays", "`[]` is inferred as `never[]`, so nothing can be added", "setTodos only accepts functions", "Objects must be frozen"],
      answer: 1,
      explanation: "An empty array literal with no context infers `never[]`. Write `useState<Task[]>([])`.",
    },
    {
      id: "q-current-target",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In `onChange={(e) => ...}` on an `<input>`, which expression is typed as `HTMLInputElement`?",
      options: ["`e.target`", "`e.currentTarget`", "`e.nativeEvent`", "`e.relatedTarget`"],
      answer: 1,
      explanation: "`currentTarget` is the element the handler is attached to, typed by the generic of `ChangeEvent<HTMLInputElement>`. `target` is typed `EventTarget` because it may be a descendant.",
    },
    {
      id: "q-react19-ref",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In React 19, a function component must be wrapped in `forwardRef` to receive a `ref` from its parent.",
      answer: false,
      explanation: "React 19 passes `ref` as a regular prop to function components; `forwardRef` is no longer necessary.",
    },
    {
      id: "q-generic-tsx",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In a `.tsx` file, what must you write instead of `const List = <T>(props: ListProps<T>) => ...` so `<T>` is not parsed as JSX? Give just the type parameter syntax.",
      accepted: ["<T,>", "<T, >", "<T extends unknown>"],
      explanation: "`<T,>` (or `<T extends unknown>`) disambiguates a type parameter list from a JSX tag. Function declarations (`function List<T>(...)`) do not have this problem.",
    },
    {
      id: "q-union-state",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `type S = { status: "ok"; n: number } | { status: "err"; msg: string };\nconst states: S[] = [{ status: "ok", n: 2 }, { status: "err", msg: "x" }];\nconsole.log(states.map((s) => (s.status === "ok" ? s.n * 10 : s.msg.length)));` },
      options: ["[ 20, 1 ]", "[ 2, 'x' ]", "[ 20, 'x' ]", "A type error prevents running"],
      answer: 0,
      explanation: "Narrowing on `status` selects the variant: `20` for the ok state and `\"x\".length === 1` for the error state.",
    },
  ],

  recap: [
    "Components are functions: type the props parameter; `children` is a `ReactNode` prop; `React.FC` is optional.",
    "`ComponentProps<\"button\">` passes native props (and `ref` in React 19) through wrapper components.",
    "Give `useState` a generic for `null`/empty initial values; let `useReducer` infer from a typed reducer.",
    "`useRef<HTMLElement>(null)` for DOM refs (argument required in React 19); use `currentTarget` in event handlers.",
    "Discriminated unions + exhaustive switches model UI state without impossible combinations.",
    "Typed context includes `null` and is read through a hook that throws without a provider; generic components infer `T` from props.",
  ],

  flashcards: [
    { id: "fc-reactnode", kind: "definition", front: "`React.ReactNode`", back: "Anything React can render: elements, strings, numbers, arrays, fragments, portals, `null`, `undefined`, booleans." },
    { id: "fc-componentprops", kind: "syntax", front: "All props of a native `<input>`", back: "`React.ComponentProps<\"input\">` (includes `ref` in React 19); `ComponentPropsWithoutRef<\"input\">` excludes it." },
    { id: "fc-useref19", kind: "concept", front: "`useRef<HTMLInputElement>(null)` in React 19 returns…", back: "`RefObject<HTMLInputElement | null>`; an argument is required and `current` is mutable." },
    { id: "fc-change-event", kind: "syntax", front: "Type of an input change handler", back: "`(e: React.ChangeEvent<HTMLInputElement>) => void`; read `e.currentTarget.value`." },
    { id: "fc-context-hook", kind: "mistake", front: "`useContext(Ctx)!`: what is wrong?", back: "It hides a missing provider. Use a custom hook that checks for `null` and throws a descriptive error." },
  ],

  references: [
    { label: "React: Using TypeScript", url: "https://react.dev/learn/typescript" },
    { label: "React 19 upgrade guide: TypeScript changes", url: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide#typescript-changes" },
    { label: "TypeScript Handbook: JSX", url: "https://www.typescriptlang.org/docs/handbook/jsx.html" },
    { label: "React TypeScript Cheatsheet", url: "https://react-typescript-cheatsheet.netlify.app/" },
  ],
};

export default typescriptWithReact;
