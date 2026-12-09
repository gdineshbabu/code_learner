import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Conditional rendering                                             */
/* -------------------------------------------------------------------------- */

const conditionalRendering: Lesson = {
  slug: "conditional-rendering",
  title: "Conditional Rendering: if, Ternaries, && and Lookup Tables",
  level: "beginner",
  minutes: 30,
  summary: "Choose what a component shows based on props and state, using plain JavaScript control flow, and avoid the classic `0 &&` and state-loss pitfalls.",
  objectives: [
    "Render different UI with early returns, ternaries, `&&` and element variables",
    "Explain which values React renders and which it ignores (null, undefined, booleans)",
    "Avoid the `0 &&` pitfall and other falsy-value surprises",
    "Replace long if/else chains with lookup tables for status-driven UI",
    "Predict whether toggling a branch keeps or resets component state",
  ],
  keyConcepts: ["Early return", "Ternary operator", "Logical AND (&&)", "Returning null", "Element variables", "Lookup tables", "Conditional classes", "Position in the tree"],

  what: `**Conditional rendering** means a component returns different UI depending on its props or state: a spinner while loading, an error message on failure, a list when data arrives, a "Log in" button for guests and an avatar for users.

React has **no special template syntax** for conditions (no \`v-if\` or \`*ngIf\`). A component is a JavaScript function that returns JSX, so you use ordinary JavaScript: \`if\` statements, the ternary operator \`cond ? a : b\`, logical \`&&\`, variables that hold JSX, and objects that map a status to a piece of UI.`,

  why: `Almost every real screen has several states: loading, empty, error, success, permission denied, feature flag off. If you render them carelessly you get flickering "0" characters on the page, crashes from reading properties of \`undefined\` while data loads, or form inputs that mysteriously lose what the user typed when a sibling toggles.

Knowing the exact rules (which values render, and how React decides whether a component in a branch is the *same* component as before) lets you model every state explicitly and keep the UI predictable.`,

  how: `A component's return value is a tree of React elements. When you write \`{condition && <Panel />}\`, JavaScript evaluates the expression first; React only ever sees the **result**:

1. If the result is a **React element**, it is rendered.
2. If it is a **string or number**, it is rendered as text, including \`0\` and \`NaN\`.
3. If it is \`null\`, \`undefined\`, \`true\` or \`false\`, React renders **nothing** for that slot.

Because the decision is made by plain JavaScript on every render, the UI is always a function of current props and state. React then compares the new element tree with the previous one. If a slot used to hold \`<Panel />\` and now holds \`null\`, the \`Panel\` instance is **unmounted** and its state is destroyed. If the same component type stays at the same position, it is **kept** and its state survives, even if you reached it through a different \`if\` branch.`,

  subtopics: [
    {
      title: "Early return and returning null",
      body: `The clearest way to handle "whole component" states is an **early return** at the top of the function. Returning \`null\` renders nothing at all.

Hooks must still be called unconditionally, so put every hook call **before** the first early return.

> [!WARNING]
> \`return;\` (implicitly \`undefined\`) is allowed since React 18. Before React 18 returning \`undefined\` from a component threw an error, so older code always wrote \`return null\`. Prefer the explicit \`null\` for readability.`,
      code: {
        language: "tsx",
        code: `function OrderSummary({ order, isLoading }: Props) {
  const [expanded, setExpanded] = useState(false); // hooks first

  if (isLoading) return <Spinner />;
  if (!order) return null;               // nothing to show

  return <Summary order={order} expanded={expanded} onToggle={() => setExpanded(e => !e)} />;
}`,
      },
    },
    {
      title: "Ternary and logical && inside JSX",
      body: `Inside JSX you can only write **expressions**, not statements, so \`if\` is not allowed between braces. Use:

- \`cond ? <A /> : <B />\` to choose between two outputs.
- \`cond && <A />\` to show something or nothing.
- \`cond ? <A /> : null\` when \`cond\` might be a number or string.

Nesting ternaries more than one level deep quickly becomes unreadable; move the logic to a variable or a helper component instead.`,
      code: {
        language: "tsx",
        code: `<header>
  {user ? <Avatar user={user} /> : <LoginButton />}
  {unread > 0 && <Badge count={unread} />}
</header>`,
      },
    },
    {
      title: "The `0 &&` pitfall",
      body: `\`a && b\` returns \`a\` when \`a\` is falsy, not \`false\`. When \`a\` is the number \`0\`, the expression evaluates to \`0\`, and React **renders numbers**. The user sees a stray "0" on the page. The same happens with \`NaN\`. An empty string \`""\` renders as an empty text node (invisible, but still present).

Fix it by making the left side a real boolean: \`items.length > 0 && …\`, \`!!count && …\`, or use a ternary with \`null\`.`,
      code: {
        language: "tsx",
        code: `{messages.length && <MessageList messages={messages} />}      // shows "0" when empty
{messages.length > 0 && <MessageList messages={messages} />}  // correct`,
      },
    },
    {
      title: "Element variables and lookup tables",
      body: `When the logic is bigger than a single expression, compute the JSX **before** the \`return\` and store it in a variable. JSX is just a value, so you can assign it, put it in arrays or objects, and pass it around.

For status-driven UI (\`"idle" | "loading" | "error" | "success"\`) a **lookup table** keyed by status is often cleaner than an if/else chain, and TypeScript can check that every status is handled with \`Record<Status, …>\`.`,
      code: {
        language: "tsx",
        code: `type Status = "draft" | "published" | "archived";

const BADGE: Record<Status, { label: string; tone: string }> = {
  draft: { label: "Draft", tone: "gray" },
  published: { label: "Live", tone: "green" },
  archived: { label: "Archived", tone: "amber" },
};

function StatusBadge({ status }: { status: Status }) {
  const { label, tone } = BADGE[status];
  return <span className={\`badge badge-\${tone}\`}>{label}</span>;
}`,
      },
    },
    {
      title: "Conditional classes and attributes",
      body: `Often you do not need a different element, just a different class, style or attribute. Build the \`className\` string conditionally (template literal, array \`filter(Boolean).join(" ")\`, or a small utility like \`clsx\`). Attributes with \`undefined\` values are omitted from the DOM, so \`aria-current={isActive ? "page" : undefined}\` only appears when needed.`,
      code: {
        language: "tsx",
        code: `<a
  href={href}
  className={["nav-link", isActive && "active", disabled && "disabled"].filter(Boolean).join(" ")}
  aria-current={isActive ? "page" : undefined}
>
  {label}
</a>`,
      },
    },
    {
      title: "Toggling keeps or resets state: position matters",
      body: `React identifies a component by its **type and position** in the tree, not by which \`if\` branch produced it. Two consequences:

- \`isEditing ? <input /> : <input />\`: both branches produce the same type at the same position, so React **reuses** the DOM input and its state.
- \`{show && <Form />}\`: when \`show\` becomes \`false\` the slot becomes empty, \`Form\` **unmounts** and its state is lost. Showing it again mounts a fresh instance.

If you want to *hide* without losing state, keep the component mounted and hide it with CSS (\`hidden\` attribute or a class). If you want to *reset* state between two similar branches, give them different \`key\`s (covered in the next lesson).`,
    },
  ],

  syntax: {
    body: "The five building blocks of conditional rendering, all plain JavaScript:",
    code: {
      language: "tsx",
      code: `function Example({ status, items, user }: Props) {
  // 1. Early return
  if (status === "loading") return <Spinner />;

  // 2. Element variable
  let footer = null;
  if (user?.isAdmin) footer = <AdminTools />;

  return (
    <section>
      {/* 3. Ternary: one of two */}
      {user ? <p>Hi, {user.name}</p> : <a href="/login">Log in</a>}

      {/* 4. Logical AND with a real boolean */}
      {items.length > 0 && <List items={items} />}

      {/* 5. Lookup table */}
      {ICONS[status]}

      {footer}
    </section>
  );
}`,
    },
  },

  examples: [
    {
      id: "what-renders",
      title: "Which values does React actually render?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of how React turns child values into text.
// null, undefined and booleans render nothing; strings and numbers render.
function renderChild(value) {
  if (value === null || value === undefined || typeof value === "boolean") return "";
  return String(value);
}

const count = 0;
const name = "";
const cases = {
  "count && 'Inbox'": count && "Inbox",
  "count > 0 && 'Inbox'": count > 0 && "Inbox",
  "name && 'Hi'": name && "Hi",
  "null": null,
  "true": true,
  "NaN": NaN,
};

for (const [expr, value] of Object.entries(cases)) {
  console.log(expr.padEnd(22), "→", JSON.stringify(renderChild(value)));
}`,
      expectedOutput: `count && 'Inbox'       → "0"
count > 0 && 'Inbox'   → ""
name && 'Hi'           → ""
null                   → ""
true                   → ""
NaN                    → "NaN"`,
      explanation: "The model mirrors React's rules for children. `count && 'Inbox'` evaluates to `0`, a number, so React would print a literal \"0\". Comparing with `> 0` produces `false`, which renders nothing. An empty string renders an empty (invisible) text node. `NaN` is a number too, so it is printed.",
    },
    {
      id: "early-return-tsx",
      title: "Loading, error, empty and success states",
      level: "intermediate",
      language: "tsx",
      code: `type State<T> =
  | { status: "loading" }
  | { status: "error"; error: Error }
  | { status: "success"; data: T };

function ProductList({ state }: { state: State<Product[]> }) {
  if (state.status === "loading") return <Spinner label="Loading products" />;
  if (state.status === "error") return <ErrorMessage error={state.error} />;
  if (state.data.length === 0) return <EmptyState message="No products yet" />;

  return (
    <ul>
      {state.data.map((p) => (
        <li key={p.id}>{p.name}</li>
      ))}
    </ul>
  );
}`,
      explanation: "A discriminated union makes impossible states impossible: `data` only exists when `status` is `\"success\"`, so TypeScript narrows the type after each early return. Each state gets its own explicit UI instead of a tangle of `isLoading && !error && data && …` checks.",
    },
    {
      id: "lookup-table",
      title: "Lookup table instead of an if/else chain",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const STATUS_UI = {
  pending: { label: "Pending", icon: "⏳" },
  shipped: { label: "Shipped", icon: "🚚" },
  delivered: { label: "Delivered", icon: "✅" },
};
const FALLBACK = { label: "Unknown", icon: "❔" };

function statusBadge(status) {
  // Object.hasOwn avoids matching inherited keys like "toString"
  const ui = Object.hasOwn(STATUS_UI, status) ? STATUS_UI[status] : FALLBACK;
  return ui.icon + " " + ui.label;
}

console.log(statusBadge("shipped"));
console.log(statusBadge("delivered"));
console.log(statusBadge("toString"));`,
      expectedOutput: `🚚 Shipped
✅ Delivered
❔ Unknown`,
      explanation: "In a React component the table values would be JSX elements or props for one, but the logic is identical. Adding a new status means adding one entry rather than editing a chain of conditions. `Object.hasOwn` guards against prototype keys: `STATUS_UI[\"toString\"]` would otherwise return a function.",
    },
    {
      id: "state-preserved",
      title: "Advanced: same position keeps state, empty slot destroys it",
      level: "advanced",
      language: "tsx",
      code: `function Profile({ isEditing }: { isEditing: boolean }) {
  return (
    <div>
      {/* Same type (input) at the same position in both branches:
          React reuses it, so typed text survives toggling. */}
      {isEditing ? <input placeholder="Editing" /> : <input placeholder="Viewing" disabled />}
    </div>
  );
}

function Settings({ open }: { open: boolean }) {
  return (
    <div>
      {/* When open becomes false, the slot holds false: Draft unmounts and
          its useState is discarded. Reopening starts from scratch. */}
      {open && <Draft />}

      {/* To hide while keeping state, keep it mounted: */}
      <div hidden={!open}>
        <Draft />
      </div>
    </div>
  );
}`,
      explanation: "React matches components by **type and position**. Ternary branches that yield the same type at the same slot are treated as one component whose props changed. Removing the element (`false`) unmounts it. Hiding with the `hidden` attribute keeps the component, its state and its DOM alive, which is ideal for tabs whose form contents should survive switching.",
    },
    {
      id: "feature-flags",
      title: "Real-world: permission- and flag-driven navigation",
      level: "real-world",
      language: "tsx",
      code: `type Role = "viewer" | "editor" | "admin";

const NAV = [
  { href: "/dashboard", label: "Dashboard", minRole: "viewer" },
  { href: "/content", label: "Content", minRole: "editor" },
  { href: "/billing", label: "Billing", minRole: "admin", flag: "billing-v2" },
] as const;

const RANK: Record<Role, number> = { viewer: 0, editor: 1, admin: 2 };

function Sidebar({ role, flags, pathname }: { role: Role; flags: Set<string>; pathname: string }) {
  const visible = NAV.filter(
    (item) => RANK[role] >= RANK[item.minRole] && (!("flag" in item) || flags.has(item.flag)),
  );

  if (visible.length === 0) return null;

  return (
    <nav aria-label="Main">
      {visible.map((item) => (
        <a
          key={item.href}
          href={item.href}
          className={pathname === item.href ? "nav-link active" : "nav-link"}
          aria-current={pathname === item.href ? "page" : undefined}
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
}`,
      explanation: "Rather than scattering `{isAdmin && …}` through JSX, the conditions are expressed as **data** (minimum role, feature flag) and filtered before rendering. This keeps the JSX flat and makes it easy to unit-test `visible` separately. Remember that hiding a link is not security: the server must enforce permissions too.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Toggle a condition and watch which nodes of the render tree are created, kept or removed. A component that disappears from its slot is unmounted (its state is gone); one that stays at the same position with the same type is re-rendered and keeps its state.",
  },

  internals: `### What React sees

JSX compiles to calls like \`jsx(type, props)\` that produce plain element objects. By the time React receives the children array, every \`&&\` and \`?:\` has already been evaluated. A child slot therefore holds an element, a string, a number, an array, or one of the "holes" \`null\`, \`undefined\`, \`true\`, \`false\`.

During reconciliation React walks the children **by index** (unless keys are present). Holes still occupy an index. That is why

\`\`\`tsx
<>
  {showBanner && <Banner />}
  <Form />
</>
\`\`\`

does **not** remount \`Form\` when the banner toggles: \`Form\` is always at index 1, and slot 0 just switches between \`<Banner />\` and \`false\`.

### Mount, update, unmount

- Slot goes from hole → element: React **mounts** a new instance (runs initial state, effects).
- Same type at same slot: React **updates** the existing instance with new props.
- Element → hole, or a different type: the old subtree is **unmounted** (effect cleanups run, state discarded) and a new one is mounted if needed.

The full diffing algorithm, including how different element types are handled, is covered in the *Reconciliation* lesson later in the course.`,

  mistakes: [
    {
      title: "Using a number on the left of &&",
      explanation: "`0 && <X />` evaluates to `0`, which React renders as text. Convert the condition to a boolean.",
      wrong: { language: "tsx", code: `{cart.items.length && <CheckoutButton />}` },
      right: { language: "tsx", code: `{cart.items.length > 0 && <CheckoutButton />}` },
    },
    {
      title: "Calling hooks after an early return",
      explanation: "Hooks must run in the same order on every render. An early return above a hook means the hook is skipped on some renders, which breaks React's hook bookkeeping and throws \"Rendered fewer hooks than expected\".",
      wrong: { language: "tsx", code: `function Panel({ user }) {\n  if (!user) return null;\n  const [tab, setTab] = useState("info"); // sometimes not called\n  // ...\n}` },
      right: { language: "tsx", code: `function Panel({ user }) {\n  const [tab, setTab] = useState("info"); // always called\n  if (!user) return null;\n  // ...\n}` },
    },
    {
      title: "Reading data before checking it exists",
      explanation: "While data is loading it is usually `undefined`. Accessing `data.items` before the guard throws a TypeError and crashes the tree (or hits the nearest error boundary).",
      wrong: { language: "tsx", code: `return <h1>{data.title}</h1>; // data is undefined on first render` },
      right: { language: "tsx", code: `if (!data) return <Spinner />;\nreturn <h1>{data.title}</h1>;` },
    },
    {
      title: "Unmounting a component when you only wanted to hide it",
      explanation: "`{open && <Editor />}` destroys the editor's state every time it closes. If the user should find their draft again, keep it mounted and hide it with CSS or the `hidden` attribute, or lift the draft state up.",
    },
  ],

  bestPractices: [
    "Handle whole-component states (loading, error, empty, not found) with early returns at the top, after all hook calls.",
    "Make the left side of `&&` a real boolean (`> 0`, `!= null`, `Boolean(x)`) so no stray `0` is rendered.",
    "Keep ternaries one level deep; extract nested conditions into element variables or small components.",
    "Model mutually exclusive states with a discriminated union or a `status` field instead of several independent booleans.",
    "Use lookup tables (`Record<Status, …>`) for status → UI mappings so TypeScript flags unhandled cases.",
    "Decide deliberately between unmounting (state resets) and hiding (state survives).",
  ],

  interview: [
    {
      question: "Why does `{count && <Badge />}` sometimes render 0?",
      answer: "`&&` returns its left operand when it is falsy. With `count === 0` the expression's value is the number `0`. React ignores `null`, `undefined` and booleans but renders numbers and strings as text, so `0` appears in the DOM. Use `count > 0 && …` or a ternary returning `null`.",
      level: "beginner",
    },
    {
      question: "What is the difference between returning null from a component and not rendering the component at all?",
      answer: "If the parent does not render the component, there is no instance: no state, no effects. If the component renders and returns `null`, it is still mounted: its hooks run, its state persists and its effects run; it just contributes no DOM. Returning `null` is useful when a component needs to keep state or subscriptions while being visually empty.",
      level: "intermediate",
    },
    {
      question: "A form inside a conditionally shown panel loses its input whenever the panel is closed. Why, and how would you fix it?",
      answer: "When the condition is false the slot holds `false`, so React unmounts the form and discards its state. Fixes: keep the form mounted and hide it (`hidden` attribute or CSS), lift the form state to a parent that stays mounted, or persist the draft (e.g. in a store or `sessionStorage`).",
      level: "intermediate",
    },
    {
      question: "How does React decide whether a component in an if/else branch is the same instance as before?",
      answer: "By element type and position (and key, if provided) in the parent's children, not by which branch of code created it. If both branches produce the same type at the same index, React updates the existing instance and preserves its state. Different types, or a different key, cause an unmount and a fresh mount.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "renderable-text",
      title: "Model React's child rendering rules",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `renderText(children)` that takes an **array** of child values and returns the text React would put in the DOM, joining rendered values with no separator. Rules: `null`, `undefined`, `true` and `false` render nothing; strings render as-is; numbers (including `0` and `NaN`) render via `String()`; nested arrays are flattened recursively.",
      requirements: ["Skip null, undefined and booleans", "Render numbers and strings", "Flatten nested arrays of any depth"],
      input: `renderText(["Inbox ", 0 && "(new)", null, [" ", 3, false]])`,
      expectedOutput: `"Inbox 0 3"`,
      starter: `function renderText(children) {
  // Return the concatenated text for the children array.
  return children.join("");
}
`,
      hints: [
        "Loop over the array and decide per value: skip, recurse, or convert to string.",
        "`typeof value === \"boolean\"` catches both true and false; `value == null` catches null and undefined.",
        "For arrays, call `renderText(value)` recursively and append the result.",
      ],
      tests: [
        { description: "skips null, undefined and booleans", call: `renderText(["a", null, undefined, true, false, "b"])`, expected: "ab" },
        { description: "renders 0 from a && expression", call: `renderText(["Inbox ", 0 && "(new)"])`, expected: "Inbox 0" },
        { description: "flattens nested arrays", call: `renderText(["x", ["y", [1, false]], "z"])`, expected: "xy1z" },
        { description: "NaN is rendered", call: `renderText([NaN])`, expected: "NaN", hidden: true },
        { description: "empty array renders empty string", call: `renderText([])`, expected: "", hidden: true },
      ],
      solution: `function renderText(children) {
  let out = "";
  for (const child of children) {
    if (child == null || typeof child === "boolean") continue; // holes
    if (Array.isArray(child)) out += renderText(child);       // fragments / lists
    else out += String(child);                                 // strings and numbers
  }
  return out;
}`,
      explanation: "This is exactly the rule set React applies to children: `null`, `undefined` and booleans are holes; numbers and strings become text nodes; arrays are flattened. The naive `join` fails because `Array.prototype.join` turns `null` into \"\" but `true` into \"true\" and does not apply React's rules to nested arrays consistently.",
    },
    {
      kind: "code",
      id: "resolve-view",
      title: "Pick the view for a request state",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write \`resolveView(state)\` that returns which view a data-fetching component should render. \`state\` has the shape \`{ isLoading: boolean; error: string | null; items: string[] | undefined }\`. Return one of \`"spinner"\`, \`"error"\`, \`"empty"\`, \`"list"\` using these priorities:

1. An error wins over everything (even if loading is still true from a retry).
2. Otherwise, loading with no items yet → \`"spinner"\`. Loading while items already exist (a background refresh) → \`"list"\`.
3. Not loading and items missing or empty → \`"empty"\`.
4. Otherwise \`"list"\`.`,
      requirements: ["Return one of the four view names", "Respect the priority order", "Show stale items during a background refresh"],
      starter: `function resolveView(state: { isLoading: boolean; error: string | null; items?: string[] }): string {
  if (state.isLoading) return "spinner";
  return "list";
}
`,
      hints: [
        "Check `error` first with an early return.",
        "For loading, distinguish `items` being undefined/empty from having data.",
        "Use `!state.items || state.items.length === 0` to detect the empty case.",
      ],
      tests: [
        { description: "error wins", call: `resolveView({ isLoading: true, error: "boom", items: undefined })`, expected: "error" },
        { description: "first load shows spinner", call: `resolveView({ isLoading: true, error: null, items: undefined })`, expected: "spinner" },
        { description: "background refresh keeps list", call: `resolveView({ isLoading: true, error: null, items: ["a"] })`, expected: "list" },
        { description: "loaded but empty", call: `resolveView({ isLoading: false, error: null, items: [] })`, expected: "empty" },
        { description: "loaded with data", call: `resolveView({ isLoading: false, error: null, items: ["a", "b"] })`, expected: "list", hidden: true },
        { description: "not loading, undefined items is empty", call: `resolveView({ isLoading: false, error: null, items: undefined })`, expected: "empty", hidden: true },
      ],
      solution: `function resolveView(state: { isLoading: boolean; error: string | null; items?: string[] }): string {
  const hasItems = !!state.items && state.items.length > 0;
  if (state.error) return "error";
  if (state.isLoading) return hasItems ? "list" : "spinner";
  if (!hasItems) return "empty";
  return "list";
}`,
      explanation: "Each `if` corresponds to an early return in the component. Ordering them by priority makes the rules explicit and testable. Showing existing items during a refresh (instead of flashing a spinner) is the behaviour libraries such as TanStack Query encourage with `isLoading` vs `isFetching`.",
    },
    {
      kind: "self-check",
      id: "refactor-nested-ternary",
      title: "Refactor a nested ternary",
      difficulty: "easy",
      language: "tsx",
      prompt: `Refactor this component so it has no nested ternaries and no \`0 &&\` bug:

\`\`\`tsx
function Inbox({ loading, error, messages }) {
  return (
    <div>
      {loading ? <Spinner /> : error ? <p>{error}</p> : messages.length ? (
        <>
          {messages.filter((m) => !m.read).length && <span>New!</span>}
          <List messages={messages} />
        </>
      ) : <p>No messages</p>}
    </div>
  );
}
\`\`\``,
      requirements: ["Use early returns for loading, error and empty", "Fix the unread badge", "Keep the same visible output"],
      hints: ["Start with `if (loading) return …`.", "Compute `unreadCount` in a variable and compare it with `> 0`."],
      checklist: [
        "Loading, error and empty states are early returns",
        "The unread badge uses a boolean condition (`unreadCount > 0`)",
        "No ternary is nested inside another ternary",
        "The success branch renders the badge and the list",
      ],
      solution: `function Inbox({ loading, error, messages }) {
  if (loading) return <Spinner />;
  if (error) return <p>{error}</p>;
  if (messages.length === 0) return <p>No messages</p>;

  const unreadCount = messages.filter((m) => !m.read).length;
  return (
    <div>
      {unreadCount > 0 && <span>New!</span>}
      <List messages={messages} />
    </div>
  );
}`,
      explanation: "Early returns turn a deep expression into a flat list of cases. The original badge rendered `0` when every message was read; comparing with `> 0` produces a boolean that React ignores when false.",
    },
  ],

  quiz: [
    {
      id: "q-zero",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With `items = []`, what appears in the DOM?",
      code: { language: "tsx", code: `<p>{items.length && "You have items"}</p>` },
      options: ["Nothing (an empty <p>)", "<p>0</p>", "<p>false</p>", "React throws an error"],
      answer: 1,
      optionNotes: ["`0 && …` evaluates to `0`, which React renders.", null, "The expression's value is `0`, not `false`.", "Numbers are valid children."],
      explanation: "`&&` returns the falsy left operand `0`. React renders numbers as text, so the paragraph contains \"0\".",
    },
    {
      id: "q-ignored",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which child values does React render as **nothing**? (Select all that apply)",
      options: ["null", "undefined", "false", "0", "\"\" (empty string)", "true"],
      answers: [0, 1, 2, 5],
      optionNotes: [null, null, null, "Numbers are rendered, including 0.", "An empty string creates an empty text node; it is still a rendered string, just invisible.", null],
      explanation: "`null`, `undefined`, `true` and `false` are holes. Numbers and strings are rendered as text.",
    },
    {
      id: "q-hook-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is wrong with this component?",
      code: { language: "tsx", code: `function Cart({ items }) {\n  if (items.length === 0) return <Empty />;\n  const [coupon, setCoupon] = useState("");\n  return <CartView items={items} coupon={coupon} onCoupon={setCoupon} />;\n}` },
      options: [
        "Nothing; early returns are fine anywhere",
        "useState is called conditionally, violating the Rules of Hooks",
        "Components cannot return different element types",
        "`items.length === 0` should be `!items`",
      ],
      answer: 1,
      explanation: "When the cart becomes empty, the hook is skipped, so the number of hooks changes between renders. Move `useState` above the early return.",
    },
    {
      id: "q-hide-vs-unmount",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A tabbed settings page renders `{tab === \"profile\" && <ProfileForm />}`. Users complain their unsaved profile edits vanish when they look at another tab. Which change preserves the edits with the least code?",
      options: [
        "Wrap ProfileForm in React.memo",
        "Render `<div hidden={tab !== \"profile\"}><ProfileForm /></div>` so it stays mounted",
        "Add a key to ProfileForm",
        "Use a ternary instead of &&",
      ],
      answer: 1,
      optionNotes: ["Memo skips re-renders; it does not prevent unmounting.", null, "A key controls identity, it does not keep an unmounted component alive.", "Switching to another tab still removes ProfileForm from that slot."],
      explanation: "Keeping the component mounted and hiding it preserves its state. Lifting state up is the other common option.",
    },
    {
      id: "q-same-position",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "In `{isAdmin ? <Counter label=\"admin\" /> : <Counter label=\"user\" />}`, toggling `isAdmin` resets the Counter's internal state.",
      answer: false,
      explanation: "Both branches render the same component type at the same position, so React treats it as one instance receiving new props. Its state is preserved. Add different `key`s to force a reset.",
    },
    {
      id: "q-return-undefined",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What value should a component return to render nothing? (one word)",
      accepted: ["null"],
      explanation: "Returning `null` renders nothing while keeping the component mounted. Returning `undefined` is also allowed since React 18, but `null` is the explicit convention.",
    },
  ],

  recap: [
    "Conditional rendering is plain JavaScript: early returns, ternaries, `&&`, element variables and lookup tables.",
    "React renders strings and numbers (including 0 and NaN); it ignores null, undefined, true and false.",
    "Always give `&&` a boolean left side to avoid rendering a stray 0.",
    "Call all hooks before any early return.",
    "Removing an element from its slot unmounts it and discards state; the same type at the same position keeps state.",
    "Hide with CSS or `hidden` when state should survive; unmount when it should reset.",
  ],

  flashcards: [
    { id: "fc-zero", kind: "mistake", front: "Why does `{n && <X />}` show 0?", back: "`&&` returns the falsy operand `0`, and React renders numbers. Use `n > 0 && <X />`." },
    { id: "fc-holes", kind: "definition", front: "Which children render nothing?", back: "`null`, `undefined`, `true`, `false`." },
    { id: "fc-null", kind: "concept", front: "Component returns `null`: is it mounted?", back: "Yes. Its hooks, state and effects still run; it just produces no DOM." },
    { id: "fc-identity", kind: "interview", front: "How does React know a component in a branch is the same as before?", back: "Same type, same position (and same key) in the parent's children." },
    { id: "fc-lookup", kind: "syntax", front: "Exhaustive status → UI mapping in TypeScript?", back: "`const UI: Record<Status, ReactNode> = { … }` then `UI[status]`." },
  ],

  references: [
    { label: "react.dev: Conditional Rendering", url: "https://react.dev/learn/conditional-rendering" },
    { label: "react.dev: Preserving and Resetting State", url: "https://react.dev/learn/preserving-and-resetting-state" },
    { label: "MDN: Logical AND (&&)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_AND" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Lists and keys                                                    */
/* -------------------------------------------------------------------------- */

const listsAndKeys: Lesson = {
  slug: "lists-and-keys",
  title: "Rendering Lists and Choosing Keys",
  level: "beginner",
  minutes: 35,
  summary: "Turn arrays into elements with map, and give each item a stable key so React can match items across renders without mixing up their state.",
  objectives: [
    "Render arrays of data with `map`, after filtering and sorting immutably",
    "Explain what keys are for and how React uses them to match items",
    "Recognise the bugs caused by index keys and random keys",
    "Use keys deliberately to reset a component's state",
    "Put keys on Fragments when one item renders several elements",
  ],
  keyConcepts: ["Array.map", "key prop", "Stable identity", "Index-as-key bug", "Key-based reset", "Keyed Fragment", "Immutable sort"],

  what: `Most interfaces display collections: products, messages, table rows, menu items. In React you render a list by **transforming an array of data into an array of elements**, usually with \`Array.prototype.map\`. React renders arrays of elements just like it renders single elements.

Every element in such an array needs a **\`key\`**: a string or number that identifies *which data item* the element represents, and that is unique among its siblings. Keys are not passed to your component as a prop; they are a hint for React itself.`,

  why: `Lists change: items are added at the top, deleted from the middle, sorted, filtered. After each change React must work out which old element corresponds to which new one, so it can:

- reuse the right DOM nodes instead of recreating them (performance),
- keep each item's **state** (an open accordion, text typed into a row's input, a focused element) attached to the **right item**,
- run mount and unmount logic only for items that really appeared or disappeared.

Without good keys React falls back to matching by position. Insert an item at the top and every row's state shifts down by one, which produces bugs like a checkbox staying checked on the wrong task or an input showing another user's text.`,

  how: `When React reconciles an array of children it builds a map from **key → previous fiber** (the internal record of a mounted component). For each new child it looks up the key:

1. **Key found and same type** → reuse the instance, update its props, possibly move its DOM node.
2. **Key not found** → mount a new instance.
3. **Old keys not used** in the new list → unmount those instances (state discarded, effect cleanups run).

Keys only need to be unique **among siblings** of the same array, not globally. They must be **stable** across renders: the same data item must produce the same key every time. That is why database ids are ideal, the array index is risky when order can change, and \`Math.random()\` or \`crypto.randomUUID()\` at render time is always wrong (every render creates new keys, so everything remounts).`,

  subtopics: [
    {
      title: "Rendering arrays with map",
      body: `\`map\` returns a new array of elements, which you embed in JSX with braces. Keep the callback focused on presentation; if an item needs more than a few lines of JSX, extract a component and put the \`key\` on that component at the call site.

The key belongs on the **outermost element returned from \`map\`**, not on an element inside the item component.`,
      code: {
        language: "tsx",
        code: `function TodoList({ todos }: { todos: Todo[] }) {
  return (
    <ul>
      {todos.map((todo) => (
        <TodoItem key={todo.id} todo={todo} />
      ))}
    </ul>
  );
}`,
      },
    },
    {
      title: "Filtering and sorting before rendering",
      body: `Derive the visible list from state with \`filter\` and \`sort\` **during render**; do not store a second "filtered" copy in state that can drift out of sync.

\`Array.prototype.sort\` sorts **in place** and would mutate props or state. Use \`toSorted()\` (ES2023) or copy first with \`[...items].sort(...)\`. For expensive derivations on large lists, \`useMemo\` (covered later) can cache the result.`,
      code: {
        language: "tsx",
        code: `const visible = products
  .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
  .toSorted((a, b) => a.price - b.price); // does not mutate products`,
      },
    },
    {
      title: "Why index keys cause bugs",
      body: `Using the array index as the key (\`key={i}\`) tells React "the item at position 0 is always the same item". That is only true if the list is **never reordered, filtered or inserted into** except at the end.

When you prepend an item, the old item 0 is now at index 1, but React sees key \`0\` and reuses the first instance for the new item. Any state held inside the item component (input text, checkbox, expanded flag) stays with the **position** instead of the data. If you do not pass a key at all, React uses the index and logs a warning.

> [!TIP]
> Index keys are acceptable for static lists that never change order and whose items have no state, such as a fixed list of footer links.`,
    },
    {
      title: "Where keys come from",
      body: `Prefer, in order:

1. An id from your data (database primary key, UUID from the server).
2. A natural unique field (an email in a user list, a URL in a link list).
3. An id generated **when the item is created**, for example \`crypto.randomUUID()\` inside the "add item" handler, then stored with the item.

Never generate keys during render. \`key={Math.random()}\` changes on every render, so React unmounts and remounts every item each time, losing state and focus and wasting work.`,
    },
    {
      title: "Keys reset state",
      body: `Keys are not only for lists. Any element can have a \`key\`, and changing it tells React "this is a different item", so the old instance is unmounted and a fresh one is mounted.

This is the idiomatic way to **reset a component's state** when the entity it shows changes, for example clearing a chat draft when switching contacts: \`<ChatPanel key={contact.id} contact={contact} />\`. It is simpler and less error-prone than an effect that watches \`contact.id\` and resets each piece of state by hand.`,
      code: {
        language: "tsx",
        code: `<ProfileEditor key={userId} userId={userId} />  // fresh state per user`,
      },
    },
    {
      title: "Fragments with keys",
      body: `When each item renders several sibling elements without a wrapper (for example a \`<dt>\` and \`<dd>\` pair in a description list), the short \`<>…</>\` syntax cannot take a key. Use the explicit \`<Fragment key={…}>\` form.`,
      code: {
        language: "tsx",
        code: `import { Fragment } from "react";

<dl>
  {terms.map((t) => (
    <Fragment key={t.id}>
      <dt>{t.term}</dt>
      <dd>{t.definition}</dd>
    </Fragment>
  ))}
</dl>`,
      },
    },
  ],

  syntax: {
    body: "Map data to elements, put a stable key on the outermost element of each item:",
    code: {
      language: "tsx",
      code: `{items.map((item) => (
  <Row key={item.id} item={item} />   // key: stable, unique among siblings
))}

// Several elements per item:
{items.map((item) => (
  <Fragment key={item.id}>
    <dt>{item.term}</dt>
    <dd>{item.text}</dd>
  </Fragment>
))}`,
    },
  },

  examples: [
    {
      id: "map-to-elements",
      title: "From data to an element tree",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A minimal stand-in for React.createElement / jsx():
const h = (type, props, ...children) => ({ type, key: props?.key ?? null, children });

const fruits = [
  { id: "f1", name: "Apple" },
  { id: "f2", name: "Banana" },
  { id: "f3", name: "Cherry" },
];

// This is what {fruits.map(f => <li key={f.id}>{f.name}</li>)} produces:
const list = h("ul", null, fruits.map((f) => h("li", { key: f.id }, f.name)));

for (const li of list.children[0]) {
  console.log(li.type, li.key, li.children[0]);
}`,
      expectedOutput: `li f1 Apple
li f2 Banana
li f3 Cherry`,
      explanation: "`map` returns an **array** of element objects, which becomes one child of the `<ul>`. Each element carries its `key` separately from its props: React extracts `key` when the element is created, which is why a component cannot read `props.key`.",
    },
    {
      id: "keyed-diff",
      title: "A keyed diff: what React does with a reordered list",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified model of keyed child reconciliation.
function diffChildren(oldKeys, newKeys) {
  const oldSet = new Set(oldKeys);
  const newSet = new Set(newKeys);
  const ops = [];
  for (const key of newKeys) {
    ops.push(oldSet.has(key) ? "keep " + key : "mount " + key);
  }
  for (const key of oldKeys) {
    if (!newSet.has(key)) ops.push("unmount " + key);
  }
  return ops;
}

// Prepend "a0" and delete "c":
console.log(diffChildren(["a", "b", "c"], ["a0", "a", "b"]));

// Same change, but with index keys (0, 1, 2 → 0, 1, 2):
console.log(diffChildren([0, 1, 2], [0, 1, 2]));`,
      expectedOutput: `[ 'mount a0', 'keep a', 'keep b', 'unmount c' ]
[ 'keep 0', 'keep 1', 'keep 2' ]`,
      explanation: "With stable keys React knows exactly one item appeared and one disappeared; `a` and `b` keep their state and DOM nodes. With index keys the key sets are identical, so React \"keeps\" all three positions and simply passes new props to each: the instance that used to show `a` now shows `a0`, and any internal state it had now belongs to the wrong item.",
    },
    {
      id: "index-key-bug",
      title: "Advanced: state attached to the wrong row",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Each mounted row instance stores local state (e.g. a draft note) by key.
function renderRows(items, getKey, instances) {
  const next = new Map();
  const output = [];
  for (const [index, item] of items.entries()) {
    const key = getKey(item, index);
    const instance = instances.get(key) ?? { draft: "" }; // reuse or mount
    next.set(key, instance);
    output.push(item.name + ": " + JSON.stringify(instance.draft));
  }
  return { instances: next, output };
}

function demo(label, getKey) {
  let items = [{ id: 1, name: "Ada" }, { id: 2, name: "Grace" }];
  let r = renderRows(items, getKey, new Map());
  r.instances.get(getKey(items[0], 0)).draft = "note for Ada"; // user types in row 0

  items = [{ id: 3, name: "Linus" }, ...items]; // prepend
  r = renderRows(items, getKey, r.instances);
  console.log(label, r.output.join(" | "));
}

demo("index key:", (item, index) => index);
demo("id key:   ", (item) => item.id);`,
      expectedOutput: `index key: Linus: "note for Ada" | Ada: "" | Grace: ""
id key:    Linus: "" | Ada: "note for Ada" | Grace: ""`,
      explanation: "This reproduces the classic bug. With index keys, the instance at key `0` (which held Ada's draft) is reused for the new first row, Linus. With id keys, Ada's instance follows Ada to position 1 and Linus gets a fresh instance. In a real app the \"draft\" would be `useState` inside the row component or an uncontrolled `<input>`.",
    },
    {
      id: "reset-with-key",
      title: "Resetting state with a key",
      level: "intermediate",
      language: "tsx",
      code: `function Messenger({ contacts }: { contacts: Contact[] }) {
  const [selectedId, setSelectedId] = useState(contacts[0].id);
  const contact = contacts.find((c) => c.id === selectedId)!;

  return (
    <div className="messenger">
      <ContactList contacts={contacts} selectedId={selectedId} onSelect={setSelectedId} />
      {/* New key per contact → Chat remounts, so its draft state starts empty */}
      <Chat key={contact.id} contact={contact} />
    </div>
  );
}

function Chat({ contact }: { contact: Contact }) {
  const [draft, setDraft] = useState("");
  return (
    <form>
      <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={\`Message \${contact.name}\`} />
      <button>Send</button>
    </form>
  );
}`,
      explanation: "Without the key, `Chat` stays at the same position with the same type, so React keeps its `draft` state and you could accidentally send a message meant for Alice to Bob. The key ties the component's identity to the contact.",
    },
    {
      id: "real-world-table",
      title: "Real-world: a sortable, filterable table",
      level: "real-world",
      language: "tsx",
      code: `type User = { id: string; name: string; email: string; createdAt: string };
type SortKey = "name" | "createdAt";

function UserTable({ users }: { users: User[] }) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");

  // Derived during render: never stored in state, never mutates props.
  const q = query.trim().toLowerCase();
  const rows = users
    .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    .toSorted((a, b) => a[sortKey].localeCompare(b[sortKey]));

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search users" />
      <table>
        <thead>
          <tr>
            <th><button onClick={() => setSortKey("name")}>Name</button></th>
            <th>Email</th>
            <th><button onClick={() => setSortKey("createdAt")}>Joined</button></th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={3}>No users match "{query}"</td></tr>
          ) : (
            rows.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </>
  );
}`,
      explanation: "Filtering and sorting are pure derivations from props and state, recomputed each render. `toSorted` avoids mutating the `users` prop. Keys are database ids, so when the sort order changes React **moves** existing `<tr>` DOM nodes rather than rewriting every cell.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Add, remove and reorder list items and watch the children of the list node. Items with stable keys keep their node (and state) while moving; new keys mount new nodes; missing keys unmount theirs.",
  },

  internals: `### How React reconciles an array of children

React stores each mounted child as a **fiber** with its \`key\` and \`type\`. When a parent re-renders with a new children array, React's child reconciler:

1. Walks old and new children **in parallel from the start** while keys match. This fast path handles the common "append" and "update in place" cases in one pass.
2. On the first mismatch, puts the remaining old fibers into a **Map keyed by key** (or by index for unkeyed children).
3. For each remaining new child, looks up the map: a hit with the same type is reused (and marked for **placement** if it must move); a miss creates a new fiber.
4. Deletes every old fiber left in the map.

Moves are detected by tracking the last placed index: an old fiber whose previous index is lower than the last reused one must be moved in the DOM. This makes moving one item to the **end** cheap, but moving the last item to the **front** moves every other node, a known trade-off of the algorithm.

### Why keys are not props

\`key\` (like \`ref\` historically) is extracted when the element is created and stored on the element object, not in \`props\`. Inside \`TodoItem\`, \`props.key\` is \`undefined\`; pass the id separately if the component needs it.

### Duplicate keys

If two siblings share a key, React logs a warning and behaviour is undefined: items can be duplicated or dropped during updates. Keys must be unique among siblings, but the same key may appear in **different** lists.

The full diffing algorithm and its heuristics are covered in the *Reconciliation* and *Virtual DOM* lessons later in this course.`,

  mistakes: [
    {
      title: "Using the index as key for a dynamic list",
      explanation: "When items are inserted, removed or reordered, index keys attach state and DOM nodes to positions rather than to items, so inputs and checkboxes show values from the wrong row.",
      wrong: { language: "tsx", code: `{todos.map((todo, i) => <TodoRow key={i} todo={todo} />)}` },
      right: { language: "tsx", code: `{todos.map((todo) => <TodoRow key={todo.id} todo={todo} />)}` },
    },
    {
      title: "Generating keys during render",
      explanation: "A key that changes every render forces React to unmount and remount every item on every update: state is lost, inputs lose focus, effects re-run.",
      wrong: { language: "tsx", code: `{items.map((item) => <Row key={crypto.randomUUID()} item={item} />)}` },
      right: { language: "tsx", code: `// Generate once when the item is created:\nconst addItem = (text) =>\n  setItems((prev) => [...prev, { id: crypto.randomUUID(), text }]);` },
    },
    {
      title: "Putting the key inside the item component",
      explanation: "The key must be on the element returned from `map`, because that is the array React reconciles. A key on an element *inside* `Row` is in a different children list and does not help.",
      wrong: { language: "tsx", code: `function Row({ item }) {\n  return <li key={item.id}>{item.name}</li>;\n}\n{items.map((item) => <Row item={item} />)}` },
      right: { language: "tsx", code: `function Row({ item }) {\n  return <li>{item.name}</li>;\n}\n{items.map((item) => <Row key={item.id} item={item} />)}` },
    },
    {
      title: "Sorting props in place",
      explanation: "`items.sort()` mutates the array that a parent owns, so the parent's data changes behind its back and React may not notice. Use `toSorted` or sort a copy.",
      wrong: { language: "tsx", code: `const sorted = props.items.sort(byName);` },
      right: { language: "tsx", code: `const sorted = props.items.toSorted(byName); // or [...props.items].sort(byName)` },
    },
  ],

  bestPractices: [
    "Use ids from your data as keys; generate ids when items are created, never during render.",
    "Only use the index as a key for static lists that are never reordered, filtered or prepended to and whose items hold no state.",
    "Put the key on the outermost element returned by `map` (use `<Fragment key>` for multi-element items).",
    "Derive filtered and sorted lists during render instead of storing duplicates in state; sort immutably with `toSorted`.",
    "Use a changing `key` to reset a component's state when the entity it displays changes.",
    "Render an explicit empty state when the derived list is empty.",
  ],

  interview: [
    {
      question: "What are keys in React and why are they needed?",
      answer: "Keys are stable identifiers on elements in an array of siblings. During reconciliation React uses them to match each new element to the instance that rendered the same item last time, so it can reuse DOM nodes and preserve component state correctly when items are inserted, removed or reordered. Without keys, React matches by index.",
      level: "beginner",
    },
    {
      question: "When is it acceptable to use the array index as a key?",
      answer: "When the list is static or only ever appended to, is never reordered or filtered, and the items have no internal state or uncontrolled inputs. In that case positions and items correspond one-to-one forever, so index keys behave the same as ids.",
      level: "intermediate",
    },
    {
      question: "How can you reset a component's state when a prop changes?",
      answer: "Give the component a `key` derived from that prop, e.g. `<Editor key={docId} docId={docId} />`. A different key means a different identity, so React unmounts the old instance and mounts a new one with fresh initial state. This avoids effects that manually reset state after the fact (which cause an extra render with stale values).",
      level: "intermediate",
    },
    {
      question: "Why does `key={Math.random()}` hurt performance and correctness?",
      answer: "Keys must be stable. A random key is different every render, so React never finds a match: it unmounts every old item and mounts new ones. That destroys state, loses focus and scroll positions, re-runs effects, and recreates all DOM nodes.",
      level: "beginner",
    },
    {
      question: "Do keys need to be globally unique?",
      answer: "No. Keys only need to be unique among siblings in the same array. Two different lists can use the same ids. Duplicate keys within one list cause a warning and unpredictable updates.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-duplicate-keys",
      title: "Detect duplicate keys",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `findDuplicateKeys(items, getKey)` that returns an array of keys that appear **more than once** among the items, each listed once, in the order they first become duplicates. React warns about exactly this situation.",
      requirements: ["Call `getKey(item)` for each item", "Return each duplicated key only once", "Return `[]` when all keys are unique"],
      input: `findDuplicateKeys([{ id: 1 }, { id: 2 }, { id: 1 }, { id: 1 }], (x) => x.id)`,
      expectedOutput: "[1]",
      starter: `function findDuplicateKeys(items, getKey) {
  return [];
}
`,
      hints: [
        "Use a Set to remember keys you have seen.",
        "Use a second Set for keys already reported as duplicates.",
        "When a key is already in `seen` but not yet in `dupes`, push it to the result.",
      ],
      tests: [
        { description: "one duplicate", call: `findDuplicateKeys([{ id: 1 }, { id: 2 }, { id: 1 }], (x) => x.id)`, expected: [1] },
        { description: "unique keys", call: `findDuplicateKeys([{ id: "a" }, { id: "b" }], (x) => x.id)`, expected: [] },
        { description: "reported once and in order", call: `findDuplicateKeys(["x", "y", "y", "x", "y"], (s) => s)`, expected: ["y", "x"] },
        { description: "empty list", call: `findDuplicateKeys([], (x) => x)`, expected: [], hidden: true },
      ],
      solution: `function findDuplicateKeys(items, getKey) {
  const seen = new Set();
  const dupes = new Set();
  const result = [];
  for (const item of items) {
    const key = getKey(item);
    if (seen.has(key) && !dupes.has(key)) {
      dupes.add(key);
      result.push(key);
    }
    seen.add(key);
  }
  return result;
}`,
      explanation: "A Set gives O(1) membership checks, so the whole scan is O(n). The second Set ensures a key that appears three times is still reported once. Running a check like this over server data in development is a quick way to catch backend bugs that would otherwise surface as React key warnings.",
    },
    {
      kind: "code",
      id: "reconcile-keyed",
      title: "Implement a keyed reconciliation plan",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`reconcile(oldKeys, newKeys)\` that returns \`{ mount, keep, unmount }\`:

- \`mount\`: keys in \`newKeys\` that were not in \`oldKeys\` (in new order),
- \`keep\`: keys present in both (in new order),
- \`unmount\`: keys in \`oldKeys\` missing from \`newKeys\` (in old order).

This is the core decision React makes for each child in a keyed list.`,
      requirements: ["Return an object with three arrays", "Preserve the specified ordering", "Run in O(n) using Sets or Maps"],
      input: `reconcile(["a", "b", "c"], ["c", "d", "a"])`,
      expectedOutput: `{ mount: ["d"], keep: ["c", "a"], unmount: ["b"] }`,
      starter: `function reconcile(oldKeys, newKeys) {
  return { mount: [], keep: [], unmount: [] };
}
`,
      hints: [
        "Build `new Set(oldKeys)` and `new Set(newKeys)`.",
        "Iterate `newKeys` once to fill `mount` and `keep`.",
        "Iterate `oldKeys` once to fill `unmount`.",
      ],
      tests: [
        { description: "mixed changes", call: `reconcile(["a", "b", "c"], ["c", "d", "a"])`, expected: { mount: ["d"], keep: ["c", "a"], unmount: ["b"] } },
        { description: "append only", call: `reconcile([1, 2], [1, 2, 3])`, expected: { mount: [3], keep: [1, 2], unmount: [] } },
        { description: "clear the list", call: `reconcile(["x", "y"], [])`, expected: { mount: [], keep: [], unmount: ["x", "y"] } },
        { description: "completely new list", call: `reconcile(["a"], ["b", "c"])`, expected: { mount: ["b", "c"], keep: [], unmount: ["a"] }, hidden: true },
      ],
      solution: `function reconcile(oldKeys, newKeys) {
  const oldSet = new Set(oldKeys);
  const newSet = new Set(newKeys);
  const mount = [];
  const keep = [];
  for (const key of newKeys) {
    (oldSet.has(key) ? keep : mount).push(key);
  }
  const unmount = oldKeys.filter((key) => !newSet.has(key));
  return { mount, keep, unmount };
}`,
      explanation: "Kept keys correspond to instances React reuses (state preserved, maybe moved); mounted keys get new instances; unmounted keys have their cleanups run and state discarded. React's real algorithm adds a fast path for matching prefixes and computes which kept nodes must physically move in the DOM.",
    },
    {
      kind: "self-check",
      id: "fix-todo-keys",
      title: "Fix a todo list that mixes up checkboxes",
      difficulty: "medium",
      language: "tsx",
      prompt: `Users report that after adding a task at the top, the checkmark jumps to a different item. Find and fix all problems:

\`\`\`tsx
function Todos() {
  const [todos, setTodos] = useState([{ text: "Buy milk" }]);
  const add = (text) => setTodos([{ text }, ...todos]);
  return (
    <ul>
      {todos.map((t, i) => (
        <li key={i}>
          <input type="checkbox" /> {t.text}
        </li>
      ))}
    </ul>
  );
}
\`\`\``,
      requirements: ["Give todos a stable id", "Use it as the key", "Decide where the checked state should live"],
      hints: ["The checkbox is uncontrolled, so its checked state lives in the DOM node tied to the key.", "Generate an id in `add`, not in render; consider storing `done` in the todo object."],
      checklist: [
        "Each todo gets an id when it is created (e.g. `crypto.randomUUID()` in `add`)",
        "`key={t.id}` replaces `key={i}`",
        "The checkbox is controlled by a `done` field (`checked={t.done}` + `onChange` that toggles it immutably), or at least keyed correctly",
        "The add handler uses the updater form `setTodos(prev => …)`",
      ],
      solution: `function Todos() {
  const [todos, setTodos] = useState([{ id: crypto.randomUUID(), text: "Buy milk", done: false }]);
  const add = (text) =>
    setTodos((prev) => [{ id: crypto.randomUUID(), text, done: false }, ...prev]);
  const toggle = (id) =>
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  return (
    <ul>
      {todos.map((t) => (
        <li key={t.id}>
          <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} /> {t.text}
        </li>
      ))}
    </ul>
  );
}`,
      explanation: "The uncontrolled checkbox kept its checked state in the DOM node at key 0; prepending reused that node for the new task. Stable ids fix the identity problem, and storing `done` in data makes the checkbox's state explicit and serialisable.",
    },
  ],

  quiz: [
    {
      id: "q-key-where",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "React still warns \"Each child in a list should have a unique key\". Why?",
      code: { language: "tsx", code: `function Item({ item }) {\n  return <li key={item.id}>{item.label}</li>;\n}\n\n<ul>{items.map((item) => <Item item={item} />)}</ul>` },
      options: [
        "`item.id` is not unique",
        "The key must be on `<Item>` inside `map`, not on the `<li>` inside the component",
        "Keys must be strings",
        "`<li>` cannot have a key",
      ],
      answer: 1,
      explanation: "React reconciles the array returned by `map`. Its elements are `<Item>` elements, and those have no key. The key on `<li>` belongs to a different children list.",
    },
    {
      id: "q-index-ok",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "In which situations is `key={index}` safe? (Select all that apply)",
      options: [
        "A static list of footer links that never changes",
        "A chat log that only appends new messages at the end and has no per-row state",
        "A sortable table of products",
        "A todo list where items can be deleted from the middle and each row has an input",
      ],
      answers: [0, 1],
      optionNotes: [null, null, "Sorting changes positions, so state and DOM would follow positions.", "Deleting shifts later items to new indexes; row inputs would show the wrong values."],
      explanation: "Index keys are safe when position and identity never diverge: static lists or append-only lists without per-item state.",
    },
    {
      id: "q-random-key",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Each `<Row>` has a `useEffect` that logs \"mount\" on mount. The parent re-renders three times with the same 5 items. How many times is \"mount\" logged in total (ignoring Strict Mode)?",
      code: { language: "tsx", code: `{items.map((item) => <Row key={Math.random()} item={item} />)}` },
      options: ["5", "10", "15", "20"],
      answer: 3,
      explanation: "The initial render mounts 5 rows. Each of the 3 re-renders generates 5 new keys, so all 5 rows unmount and 5 new rows mount each time: 5 + 3 × 5 = 20.",
    },
    {
      id: "q-props-key",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Inside a component rendered as `<Card key={id} />`, `props.key` contains the id.",
      answer: false,
      explanation: "`key` is consumed by React and not passed as a prop. Pass the value under another name (e.g. `id={id}`) if the component needs it.",
    },
    {
      id: "q-fragment-key",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Each item renders a `<dt>` and a `<dd>` with no wrapper element. Which component must you use to attach a key? (Write the component name.)",
      accepted: ["Fragment", "React.Fragment"],
      explanation: "The `<>` shorthand cannot take attributes. `<Fragment key={id}>` from `react` can.",
    },
    {
      id: "q-reset",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`<EditProfile userId={id} />` keeps showing the previous user's unsaved edits after switching users. What is the idiomatic fix?",
      options: [
        "Add a useEffect that resets each state variable when userId changes",
        "Render `<EditProfile key={id} userId={id} />`",
        "Wrap EditProfile in React.memo",
        "Store the edits in a ref",
      ],
      answer: 1,
      optionNotes: ["Works, but causes a render with stale state first and is easy to get wrong when new state is added.", null, "Memo does not reset state.", "Refs persist across renders just like state."],
      explanation: "A new key gives the component a new identity, so React mounts a fresh instance with initial state.",
    },
  ],

  recap: [
    "Render lists by mapping data to elements; filter and sort immutably during render.",
    "Every element in an array needs a key that is unique among siblings and stable across renders.",
    "React matches old and new children by key: kept keys reuse instances, new keys mount, missing keys unmount.",
    "Index keys tie state to positions and break when lists are reordered, filtered or prepended.",
    "Never generate keys during render; create ids when the data is created.",
    "Changing a key resets a component's state; use `<Fragment key>` for multi-element items.",
  ],

  flashcards: [
    { id: "fc-key-purpose", kind: "definition", front: "What is a key for?", back: "Identifying which data item an element in a sibling array represents, so React can match instances across renders." },
    { id: "fc-index", kind: "mistake", front: "Why are index keys dangerous?", back: "They identify positions, not items. Insert/reorder/delete and state follows the wrong item." },
    { id: "fc-reset", kind: "concept", front: "How do you reset a component's state when its subject changes?", back: "Change its `key`, e.g. `<Chat key={contactId} />`." },
    { id: "fc-fragment", kind: "syntax", front: "Keyed fragment syntax?", back: "`<Fragment key={id}>…</Fragment>` (the `<>` shorthand cannot take a key)." },
    { id: "fc-unique", kind: "interview", front: "Do keys need to be globally unique?", back: "No, only unique among siblings in the same array." },
  ],

  references: [
    { label: "react.dev: Rendering Lists", url: "https://react.dev/learn/rendering-lists" },
    { label: "react.dev: Preserving and Resetting State", url: "https://react.dev/learn/preserving-and-resetting-state" },
    { label: "MDN: Array.prototype.toSorted", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const conditionalAndLists: Module = {
  slug: "conditional-and-list-rendering",
  title: "Conditional Rendering, Lists and Keys",
  level: "beginner",
  introduction: `Real interfaces are dynamic: they show different things depending on state, and they display collections that grow, shrink and reorder. This module covers the two everyday techniques for that: choosing what to render with plain JavaScript conditions, and rendering arrays of data with stable keys. Along the way you will learn the rule that underpins both: React identifies components by their type, position and key, which decides whether state is preserved or reset.`,
  objectives: [
    "Render loading, error, empty and success states clearly with early returns and expressions",
    "Avoid the `0 &&` pitfall and know which values React renders",
    "Render lists with `map` and choose stable, unique keys",
    "Explain and fix bugs caused by index keys and random keys",
    "Use position and keys deliberately to preserve or reset component state",
  ],
  lessons: [conditionalRendering, listsAndKeys],
  quiz: [
    {
      id: "m4-render-values",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `<p>{0}{false}{null}{\"\"}{1}</p>` render as text?",
      options: ["01", "0false1", "1", "0null1"],
      answer: 0,
      explanation: "Numbers render (0 and 1); false, null and the empty string produce no visible text.",
    },
    {
      id: "m4-identity",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which three things does React use to decide if an element is the same component instance as in the previous render?",
      options: ["Type, position and key", "Props, state and key", "Name, file and props", "Key only"],
      answer: 0,
      explanation: "Same type at the same position in the parent's children (and the same key if one is given) means the instance is reused.",
    },
    {
      id: "m4-sort-mutation",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A child component calls `props.rows.sort(byDate)` during render. What is the problem?",
      options: [
        "sort is too slow for render",
        "It mutates the parent's array (props must be treated as read-only); use toSorted or a copy",
        "sort returns undefined",
        "Rows must be sorted on the server",
      ],
      answer: 1,
      explanation: "`sort` mutates in place. Components must not mutate props; `toSorted` returns a new array.",
    },
    {
      id: "m4-random-key",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Generating `key={crypto.randomUUID()}` inside `map` is a good way to guarantee unique keys.",
      answer: false,
      explanation: "Unique but not stable: every render produces new keys, so every item remounts and loses state.",
    },
    {
      id: "m4-scenario-hide",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A wizard renders `step === 1 ? <StepOne /> : <StepTwo />`. Both components have their own inputs. Going back from step 2 to step 1 shows step 1 empty. Why?",
      options: [
        "Ternaries always remount",
        "StepOne and StepTwo are different types, so switching unmounts the other one and its state is lost",
        "Inputs cannot hold state",
        "React batches the update",
      ],
      answer: 1,
      explanation: "Different component types at the same position replace each other. Lift the form data to the wizard (or keep both steps mounted and hidden) to keep it.",
    },
  ],
  assignment: {
    title: "Build a filterable contact list with selection",
    brief: "Build a contact list page that loads contacts (simulate with a timeout), lets the user search and sort them, select one, and edit a note for the selected contact.",
    requirements: [
      "Render explicit loading, error, empty and \"no search results\" states",
      "Filter by name/email and sort by name or date without mutating the source array",
      "Use stable ids as keys for every list item",
      "Show a notes panel for the selected contact and reset its draft when the selection changes using a key",
      "Show an unread-messages badge only when the count is greater than zero",
    ],
    acceptanceCriteria: [
      "No stray `0` ever appears when counts are zero",
      "Sorting or filtering never moves a typed note or checkbox to a different contact",
      "Switching contacts clears the draft note; switching back does not restore another contact's draft",
      "There are no React key warnings in the console",
    ],
    stretchGoals: [
      "Keep each contact's draft by lifting drafts into a `Record<id, string>` in the parent",
      "Add a 'hide archived' toggle that hides rows with CSS instead of unmounting them, and compare the behaviour",
    ],
  },
  summary: [
    "Conditional rendering uses plain JavaScript; React ignores null, undefined and booleans but renders numbers.",
    "Early returns keep multi-state components readable; hooks must come before them.",
    "Lists are rendered with map; derived lists are computed during render.",
    "Stable, sibling-unique keys let React keep state with the right item; index and random keys break that.",
    "Type, position and key decide whether a component's state is preserved or reset.",
  ],
};

export default conditionalAndLists;
