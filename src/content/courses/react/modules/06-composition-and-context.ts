import type { Lesson, Module } from "@/types/content";
import contextApi from "../lessons/composition-and-data-flow/context-api";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Component composition                                            */
/* -------------------------------------------------------------------------- */

const componentComposition: Lesson = {
  slug: "component-composition",
  title: "Component Composition: children, Slots and Specialisation",
  level: "intermediate",
  minutes: 30,
  summary: "Build flexible UIs by nesting components: the children prop, multiple slot props, specialised wrappers and passing elements instead of data.",
  objectives: [
    "Explain that `children` is an ordinary prop holding already-created elements",
    "Design components with several named slots using JSX-valued props",
    "Choose between containment, specialisation and configuration props",
    "Use composition to avoid prop drilling before reaching for context",
  ],
  keyConcepts: ["children prop", "Slots", "Containment", "Specialisation", "Composition over inheritance", "Elements vs components", "Prop drilling"],

  what: `**Composition** is how React builds big interfaces out of small ones: components render other components, and a parent can hand pre-built pieces of UI to a child to place wherever it likes.

The simplest form is the **\`children\` prop**. Anything you put between a component's opening and closing tags (\`<Card>…</Card>\`) arrives in that component as \`props.children\`. Because JSX elements are just values, you can also pass them through *any* prop, giving a component several named "slots" such as \`header\`, \`sidebar\` or \`actions\`.

React deliberately has no component inheritance. Instead of \`class AdminPage extends Page\`, you write a generic \`<Page>\` and **specialise** it by rendering it with particular props and children.`,

  why: `Real applications are full of components that share a *frame* but not *content*: modals, cards, layouts, dropdowns, table cells, form fields. Without composition you end up with:

- Ever-growing configuration props (\`showIcon\`, \`iconPosition\`, \`titleSize\`, \`footerVariant\`…) because every new use case needs a flag.
- **Prop drilling**: data passed through five intermediate components that never use it, only so the deepest one can.
- Copy-pasted layout code that drifts apart over time.

Composition solves all three. A \`<Modal>\` only owns the overlay, focus and close button; callers decide what goes inside. A layout receives the already-rendered \`<UserMenu user={user} />\` instead of the \`user\` object, so intermediate components never see the data at all.`,

  how: `JSX compiles to element objects. When you write

\`\`\`tsx
<Card title="Profile">
  <Avatar user={user} />
</Card>
\`\`\`

React (through the automatic JSX runtime) creates something like \`{ type: Card, props: { title: "Profile", children: { type: Avatar, props: { user } } } }\`. The \`<Avatar>\` element is **created by the parent**, during the parent's render, and stored in \`Card\`'s props. \`Card\` decides where (and whether) to put \`props.children\` in its own output.

Three consequences follow:

1. \`children\` has no special power; it is a prop like any other, so any prop can hold JSX.
2. The element was created in the parent's scope, so it can use the parent's variables (\`user\`) without \`Card\` knowing about them. That is what removes prop drilling.
3. When \`Card\` re-renders *on its own* (for example from its own state), the \`children\` element object is the same object as before. React sees the identical element and can skip re-rendering that subtree, a useful performance property explored in the part-B performance module.`,

  subtopics: [
    {
      title: "Containment with children",
      body: `Components that don't know their content ahead of time (boxes, dialogs, panels) should render \`children\` rather than accept data. The component owns structure, styling and behaviour; the caller owns content.

Type it with \`React.ReactNode\`, which accepts elements, strings, numbers, arrays, \`null\`, \`undefined\` and booleans (the last three render nothing).`,
      code: {
        language: "tsx",
        code: `import type { ReactNode } from "react";

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      <div className="panel-body">{children}</div>
    </section>
  );
}

// Caller decides the content
<Panel title="Billing">
  <p>Your plan renews on 1 March.</p>
  <button>Change plan</button>
</Panel>;`,
      },
    },
    {
      title: "Multiple slots via JSX props",
      body: `When a component has more than one "hole", pass each piece through its own prop. This is the React equivalent of named slots in Vue or Web Components. Slot props keep the layout logic in one place while every page supplies its own pieces.

Slots are especially useful for layout components (\`<AppShell header sidebar>\`), list items with leading/trailing adornments, and dialogs with custom footers.`,
      code: {
        language: "tsx",
        code: `function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="split">
      <div className="split-left">{left}</div>
      <div className="split-right">{right}</div>
    </div>
  );
}

<SplitPane left={<Contacts />} right={<Chat />} />;`,
      },
    },
    {
      title: "Specialisation instead of inheritance",
      body: `A "special case" of a generic component is just a component that renders the generic one with fixed props. \`WelcomeDialog\` *is a* \`Dialog\` because it returns one, not because it extends it.

The React team states they have not found use cases where component inheritance hierarchies are preferable to composition. Share non-UI logic through plain modules or custom hooks (see the Custom hooks lesson), not base classes.`,
      code: {
        language: "tsx",
        code: `function Dialog({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="dialog" aria-labelledby="dlg-title" className="dialog">
      <h2 id="dlg-title">{title}</h2>
      {children}
    </div>
  );
}

function DeleteDialog({ onConfirm }: { onConfirm: () => void }) {
  return (
    <Dialog title="Delete file?">
      <p>This cannot be undone.</p>
      <button onClick={onConfirm}>Delete</button>
    </Dialog>
  );
}`,
      },
    },
    {
      title: "Passing elements vs passing components",
      body: `There are two ways to hand UI to a child:

| Pass | Example | Who creates it | Child can pass props? |
|---|---|---|---|
| An **element** | \`icon={<StarIcon size={16} />}\` | Parent | No (props already fixed) |
| A **component** | \`icon={StarIcon}\` | Child (\`<Icon size={…} />\`) | Yes |

Prefer elements: they are simpler and the parent keeps control. Pass a component (or a render function, covered in part B under render props) when the child must supply props or data at render time. When passing a component, capitalise the local variable before using it in JSX: \`const Icon = props.icon; return <Icon />\`.`,
    },
    {
      title: "Composition as a cure for prop drilling",
      body: `Before reaching for Context, check whether intermediate components really need to know about the data. Often you can **lift the JSX** instead of passing the data down: the top-level component, which already has \`user\`, creates \`<Avatar user={user} />\` and passes it through as \`children\` or a slot. Every component in between only forwards an opaque element.

> [!TIP]
> The react.dev guidance is: try passing props, then try composition (\`children\`), and only then use context.`,
    },
  ],

  syntax: {
    body: "The three composition shapes: `children`, named slot props, and a specialised wrapper.",
    code: {
      language: "tsx",
      code: `import type { ReactNode } from "react";

type CardProps = {
  header?: ReactNode;      // named slot
  footer?: ReactNode;      // named slot
  children: ReactNode;     // default slot
};

export function Card({ header, footer, children }: CardProps) {
  return (
    <article className="card">
      {header && <header>{header}</header>}
      <div className="card-body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </article>
  );
}

// Specialisation: a fixed configuration of Card
export function StatCard({ label, value }: { label: string; value: number }) {
  return <Card header={<h3>{label}</h3>}>{value.toLocaleString()}</Card>;
}`,
    },
  },

  examples: [
    {
      id: "children-is-a-prop",
      title: "Modelling it: children is just a prop",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A miniature createElement + renderToString, to see what JSX produces.
function h(type, props, ...children) {
  return {
    type,
    props: { ...props, children: children.length === 1 ? children[0] : children },
  };
}

function render(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(render).join("");
  if (typeof node.type === "function") return render(node.type(node.props));
  return "<" + node.type + ">" + render(node.props.children) + "</" + node.type + ">";
}

function Card(props) {
  // Card does not know what its children are; it only places them.
  return h("section", null, h("h2", null, props.title), props.children);
}

const tree = h(Card, { title: "Profile" }, h("p", null, "Ada Lovelace"));
console.log(typeof tree.props.children, tree.props.children.type);
console.log(render(tree));`,
      expectedOutput: `object p
<section><h2>Profile</h2><p>Ada Lovelace</p></section>`,
      explanation: "The `<p>` element is created *before* `Card` runs and stored in `props.children`, exactly like the real automatic JSX runtime does. `Card` treats it as an opaque value and decides where to put it. Nothing about `children` is special except that JSX fills it from the content between the tags.",
    },
    {
      id: "slots-layout",
      title: "Named slots for an application shell",
      level: "intermediate",
      language: "tsx",
      code: `import type { ReactNode } from "react";

type AppShellProps = {
  header: ReactNode;
  sidebar?: ReactNode;
  children: ReactNode;
};

export function AppShell({ header, sidebar, children }: AppShellProps) {
  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr]">
      <header className="border-b">{header}</header>
      <div className="flex">
        {sidebar && <nav className="w-60 border-r">{sidebar}</nav>}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

// Each page fills the slots differently
export function SettingsPage() {
  return (
    <AppShell header={<TopBar title="Settings" />} sidebar={<SettingsNav />}>
      <ProfileForm />
    </AppShell>
  );
}`,
      explanation: "`AppShell` owns the grid, borders and responsive layout once. Pages provide content through `header`, `sidebar` and `children`. Adding a page with no sidebar needs no new flag: just omit the slot.",
    },
    {
      id: "avoid-drilling",
      title: "Removing prop drilling by passing elements",
      level: "advanced",
      language: "tsx",
      code: `// BEFORE: user is drilled through Layout and Header, which never use it
function App1({ user }: { user: User }) {
  return <Layout user={user} />;
}
function Layout({ user }: { user: User }) {
  return <Header user={user} />;
}
function Header({ user }: { user: User }) {
  return <div className="header"><Avatar user={user} /></div>;
}

// AFTER: App creates <Avatar> itself and passes the element down
function App2({ user }: { user: User }) {
  return (
    <Layout2 header={<Header2 right={<Avatar user={user} />} />}>
      <Dashboard userId={user.id} />
    </Layout2>
  );
}
function Layout2({ header, children }: { header: ReactNode; children: ReactNode }) {
  return <>{header}<main>{children}</main></>;
}
function Header2({ right }: { right: ReactNode }) {
  return <div className="header">{right}</div>;
}`,
      explanation: "In the second version, `Layout2` and `Header2` no longer depend on the `User` type at all. They are reusable, easier to test, and adding another user field never touches them. The element `<Avatar user={user} />` is created where the data lives.",
    },
    {
      id: "slot-model",
      title: "Modelling slot rendering and fallbacks",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A component that fills named slots with fallbacks, like a Card with optional header/footer.
function renderCard({ header, footer, children }) {
  const parts = [];
  if (header) parts.push("[header: " + header + "]");
  parts.push("[body: " + children + "]");
  parts.push("[footer: " + (footer ?? "default actions") + "]");
  return parts.join(" ");
}

console.log(renderCard({ children: "Hello" }));
console.log(renderCard({ header: "Title", footer: "Save | Cancel", children: "Form" }));`,
      expectedOutput: `[body: Hello] [footer: default actions]
[header: Title] [body: Form] [footer: Save | Cancel]`,
      explanation: "Slots are props, so they can be optional and have fallbacks. A missing `header` renders nothing; a missing `footer` falls back to default content. Real components do the same with `{header && <header>{header}</header>}` and `footer ?? <DefaultActions />`.",
    },
    {
      id: "modal-real-world",
      title: "Real-world: an accessible Modal that composes content",
      level: "real-world",
      language: "tsx",
      code: `import { useEffect, useRef, type ReactNode } from "react";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

export function Modal({ open, onClose, title, actions, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="modal-title">
      <h2 id="modal-title">{title}</h2>
      <div>{children}</div>
      <footer>{actions ?? <button onClick={onClose}>Close</button>}</footer>
    </dialog>
  );
}

// Usage: content and buttons belong to the caller
<Modal
  open={confirmOpen}
  onClose={() => setConfirmOpen(false)}
  title="Archive project?"
  actions={<><button onClick={archive}>Archive</button><button onClick={() => setConfirmOpen(false)}>Cancel</button></>}
>
  <p>Archived projects are read-only for all members.</p>
</Modal>;`,
      explanation: "The modal owns the behaviour that is hard to get right (native `<dialog>`, focus trapping, Escape handling) and exposes `title`, `children` and `actions` slots. Teams can build dozens of different dialogs on top of it without adding a single configuration flag.",
    },
  ],

  visualization: {
    id: "react-props-flow",
    caption: "Follow how data flows down the tree as props. Compare drilling a value through every level with passing an already-built element: the intermediate components forward the element without reading the data.",
  },

  internals: `### Where the element is created matters

JSX in a parent's return statement runs during the **parent's** render. The child receives a finished element object (\`{ $$typeof, type, props, key, ref }\`). React never calls a component just because it appears inside someone's \`children\`; it calls it when the element is actually placed into the output tree and reconciled.

### Why children can skip re-renders

During reconciliation React compares the new element with the previous one at the same position. If a component re-renders because of **its own** state change, the \`props.children\` it received from its parent is the *same object reference* as last time. React detects that the element is identical (\`oldProps === newProps\`) and bails out of re-rendering that subtree. This is why the pattern

\`\`\`tsx
<SlowContainer>{expensiveTree}</SlowContainer>
\`\`\`

can be faster than rendering \`expensiveTree\` inside \`SlowContainer\` directly when \`SlowContainer\` has frequently-changing state. (Reconciliation and bail-outs are covered in depth in part B.)

### \`children\` shape is not guaranteed

\`props.children\` may be a single element, a string, an array, \`undefined\` or a nested array. Treat it as opaque. \`React.Children\` and \`cloneElement\` exist for inspecting and modifying it, but the React docs list them as legacy-leaning APIs because they make components fragile; prefer explicit slot props or context.`,

  mistakes: [
    {
      title: "Adding a configuration flag for every variation",
      explanation: "Boolean props that toggle pieces of markup multiply combinatorially and leak layout decisions into every caller. Accept the variable piece as a slot instead.",
      wrong: {
        language: "tsx",
        code: `<Card showIcon iconName="star" iconPosition="left" showFooter footerText="Save" footerVariant="primary">
  …
</Card>`,
      },
      right: {
        language: "tsx",
        code: `<Card header={<><StarIcon /> Favourites</>} footer={<Button variant="primary">Save</Button>}>
  …
</Card>`,
      },
    },
    {
      title: "Using a lowercase variable when rendering a passed component",
      explanation: "JSX treats lowercase tags as HTML elements. If a component is passed as a prop, assign it to a capitalised variable before rendering it.",
      wrong: {
        language: "tsx",
        code: `function Button({ icon }: { icon: React.ComponentType }) {
  return <button><icon /> Save</button>; // renders an unknown <icon> DOM tag
}`,
      },
      right: {
        language: "tsx",
        code: `function Button({ icon: Icon }: { icon: React.ComponentType }) {
  return <button><Icon /> Save</button>;
}`,
      },
    },
    {
      title: "Defining components inside other components",
      explanation: "A component declared inside a parent's body is a brand-new function on every render, so React sees a different `type` each time, unmounts the old subtree and mounts a new one, losing state and focus. Declare components at module level and compose them.",
      wrong: {
        language: "tsx",
        code: `function Page() {
  function Section({ children }: { children: ReactNode }) { return <section>{children}</section>; }
  return <Section><input /></Section>; // input loses focus on every Page render
}`,
      },
      right: {
        language: "tsx",
        code: `function Section({ children }: { children: ReactNode }) { return <section>{children}</section>; }
function Page() {
  return <Section><input /></Section>;
}`,
      },
    },
  ],

  bestPractices: [
    "Give generic containers a `children` prop and keep them ignorant of the data they display.",
    "Use named slot props (`header`, `actions`, `icon`) instead of growing lists of boolean flags.",
    "Prefer passing elements (`icon={<Star />}`) over components (`icon={Star}`) unless the child must supply props.",
    "Try composition to eliminate prop drilling before introducing Context.",
    "Type slot props as `ReactNode` and keep `React.Children`/`cloneElement` for rare library cases.",
    "Declare every component at the top level of a module, never inside another component.",
  ],

  interview: [
    {
      question: "What is the `children` prop and how is it populated?",
      answer: "It is an ordinary prop that JSX fills with whatever appears between a component's opening and closing tags. With the automatic runtime, `<Card><p/></Card>` becomes `jsx(Card, { children: jsx(\"p\", {}) })`. The parent creates those elements; the child decides where to render them.",
      level: "beginner",
    },
    {
      question: "Why does React favour composition over inheritance?",
      answer: "Components are functions of props, and any prop can hold UI, so composition already covers every case inheritance would: generic containers render `children`, specialised components render generic ones with fixed props, and shared logic goes into hooks or modules. Inheritance hierarchies would couple components tightly and make it hard to mix behaviours.",
      level: "intermediate",
    },
    {
      question: "How can composition reduce prop drilling, and when is it not enough?",
      answer: "The component that owns the data creates the element that needs it and passes the element down as `children` or a slot, so intermediate components forward an opaque element instead of the data. It stops working well when many distant components at different depths need the same value (theme, current user, locale); then Context is appropriate.",
      level: "intermediate",
    },
    {
      question: "Why can wrapping an expensive subtree as `children` avoid re-renders?",
      answer: "When the wrapper re-renders because of its own state, its `children` prop is the same element object created by the parent in an earlier render. React compares element identity during reconciliation and bails out of rendering that subtree because nothing about it changed.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "render-slots",
      title: "Render a layout with named slots",
      difficulty: "easy",
      language: "javascript",
      prompt: "Elements are modelled as plain strings here. Write `renderLayout({ header, sidebar, children })` that returns the pieces joined with ` | `, in the order header, sidebar, children, **skipping slots that are `null` or `undefined`**. If `header` is missing use the fallback `\"Untitled\"`.",
      requirements: ["Order: header, sidebar, children", "Missing header → \"Untitled\"", "Skip missing sidebar/children", "Join with \" | \""],
      input: "renderLayout({ header: \"Nav\", children: \"Main\" })",
      expectedOutput: "\"Nav | Main\"",
      starter: `function renderLayout({ header, sidebar, children }) {
  // Build the list of pieces, then join them.
  return [header, sidebar, children].join(" | ");
}
`,
      hints: [
        "Start from an array `[header ?? \"Untitled\", sidebar, children]`.",
        "Filter out `null`/`undefined` with `.filter((part) => part != null)` before joining.",
      ],
      tests: [
        { description: "header and children", call: "renderLayout({ header: \"Nav\", children: \"Main\" })", expected: "Nav | Main" },
        { description: "all three slots", call: "renderLayout({ header: \"Nav\", sidebar: \"Menu\", children: \"Main\" })", expected: "Nav | Menu | Main" },
        { description: "fallback header", call: "renderLayout({ children: \"Main\" })", expected: "Untitled | Main" },
        { description: "only fallback", call: "renderLayout({})", expected: "Untitled", hidden: true },
      ],
      solution: `function renderLayout({ header, sidebar, children }) {
  return [header ?? "Untitled", sidebar, children]
    .filter((part) => part != null)
    .join(" | ");
}`,
      explanation: "Slots are just props: optional ones are skipped, and a fallback is applied with `??`. In React the equivalent is `{sidebar && <nav>{sidebar}</nav>}` and `{header ?? <h1>Untitled</h1>}`.",
    },
    {
      kind: "code",
      id: "count-drilled",
      title: "Measure prop drilling",
      difficulty: "medium",
      language: "javascript",
      prompt: `A component tree is modelled as \`{ name, uses: string[], passes: string[], children: [...] }\`: \`uses\` lists props the component reads, \`passes\` lists props it forwards to its children. Write \`drilledThrough(tree, prop)\` that returns the **names of components that pass \`prop\` without using it**, in depth-first (pre-order) order. These are the components composition could free from the prop.`,
      requirements: ["Depth-first pre-order traversal", "Include a component only if it passes but does not use the prop", "Return an array of names"],
      starter: `function drilledThrough(tree, prop) {
  const result = [];
  // visit tree and its children recursively
  return result;
}
`,
      hints: [
        "Write a recursive `visit(node)` that checks the node, then visits `node.children`.",
        "The condition is `node.passes.includes(prop) && !node.uses.includes(prop)`.",
      ],
      tests: [
        {
          description: "Layout and Header only forward user",
          call: `drilledThrough({ name: "App", uses: ["user"], passes: ["user"], children: [ { name: "Layout", uses: [], passes: ["user"], children: [ { name: "Header", uses: ["title"], passes: ["user"], children: [ { name: "Avatar", uses: ["user"], passes: [], children: [] } ] } ] } ] }, "user")`,
          expected: ["Layout", "Header"],
        },
        {
          description: "no drilling",
          call: `drilledThrough({ name: "App", uses: ["theme"], passes: [], children: [] }, "theme")`,
          expected: [],
        },
        {
          description: "siblings in order",
          call: `drilledThrough({ name: "Root", uses: [], passes: ["x"], children: [ { name: "A", uses: [], passes: ["x"], children: [] }, { name: "B", uses: ["x"], passes: ["x"], children: [] } ] }, "x")`,
          expected: ["Root", "A"],
          hidden: true,
        },
      ],
      solution: `function drilledThrough(tree, prop) {
  const result = [];
  function visit(node) {
    if (node.passes.includes(prop) && !node.uses.includes(prop)) {
      result.push(node.name);
    }
    node.children.forEach(visit);
  }
  visit(tree);
  return result;
}`,
      explanation: "A pre-order walk checks each component before its children. Components that forward a prop they never read are exactly the ones that disappear from the data path when the owner passes an element (`<Avatar user={user} />`) through `children` or a slot instead.",
    },
    {
      kind: "self-check",
      id: "refactor-flags-to-slots",
      title: "Refactor a flag-heavy component into slots",
      difficulty: "medium",
      language: "tsx",
      prompt: `Refactor this component so callers supply the variable parts as slots:

\`\`\`tsx
function Alert({ type, title, showIcon, showDismiss, onDismiss, linkText, linkHref, message }) {
  /* renders an icon if showIcon, a title, a message, an optional link and an optional dismiss button */
}
\`\`\``,
      requirements: ["Keep `type` (it controls colours)", "Replace icon/link/dismiss flags with slot props", "Body content comes from `children`"],
      hints: ["Which props describe *content* rather than *behaviour*?", "Try `icon?: ReactNode`, `action?: ReactNode`, `title: ReactNode`, `children`."],
      checklist: [
        "No boolean `show…` props remain",
        "`children` renders the message body",
        "At least one slot (`icon`, `action`) is optional and renders nothing when omitted",
        "A caller can put any element (link, button, menu) in the action slot without changing `Alert`",
      ],
      solution: `type AlertProps = {
  type: "info" | "warning" | "error";
  title: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
};

function Alert({ type, title, icon, action, children }: AlertProps) {
  return (
    <div role="alert" className={\`alert alert-\${type}\`}>
      {icon && <span className="alert-icon">{icon}</span>}
      <div>
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
      {action && <div className="alert-action">{action}</div>}
    </div>
  );
}

<Alert type="warning" title="Card expiring" icon={<ClockIcon />} action={<a href="/billing">Update</a>}>
  Your card ends in 4242 and expires this month.
</Alert>;`,
      explanation: "The refactored `Alert` owns only appearance and structure. Every content decision moved to the caller, so new needs (a dismiss button, a link, a menu) are served by passing a different element rather than adding a flag.",
    },
  ],

  quiz: [
    {
      id: "q-children-prop",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`children` is a special internal channel: it cannot be passed as a normal attribute like `<Card children={<p />} />`.",
      answer: false,
      explanation: "`children` is an ordinary prop. `<Card children={<p />} />` and `<Card><p /></Card>` produce the same props (nested content wins if both are given).",
    },
    {
      id: "q-slot-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `Card` render?",
      code: { language: "tsx", code: `function Card({ header, children }) {\n  return <div>{header}{children}{header}</div>;\n}\n<Card header={<b>Hi</b>}>body</Card>` },
      options: ["<div><b>Hi</b>body</div>", "<div><b>Hi</b>body<b>Hi</b></div>", "<div>body</div>", "An error: an element cannot be rendered twice"],
      answer: 1,
      optionNotes: ["The header is placed twice in the output.", null, "`header` is a prop and is rendered.", "Elements are immutable descriptions; the same element can appear in several places and React creates separate DOM nodes for each position."],
      explanation: "A slot is just a value. Placing the same element twice renders it twice: React creates one DOM subtree per position in the output.",
    },
    {
      id: "q-drilling-fix",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`App` has `user`. It passes it through `Page` → `Sidebar` → `Profile`, and only `Profile` uses it. What is the lightest fix recommended by react.dev before considering Context?",
      options: [
        "Store `user` in a global variable",
        "Have `App` render `<Profile user={user} />` and pass that element down as `children` or a slot",
        "Convert all components to classes and use inheritance",
        "Copy `user` into each component's state",
      ],
      answer: 1,
      explanation: "Composition lets the owner of the data create the element. `Page` and `Sidebar` forward an opaque element and no longer depend on `user`.",
    },
    {
      id: "q-lowercase",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does this render nothing useful?",
      code: { language: "tsx", code: `function Toolbar({ item }) {\n  const item2 = item;\n  return <item2 />;\n}\n<Toolbar item={SaveButton} />` },
      options: ["Components cannot be passed as props", "Lowercase JSX tags are treated as DOM elements, so React creates an `<item2>` tag", "`item2` must be wrapped in `useMemo`", "Toolbar needs a `children` prop"],
      answer: 1,
      explanation: "JSX decides between a DOM tag and a component by the first character. Rename to `const Item = item; return <Item />;`.",
    },
    {
      id: "q-children-types",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which values are valid `ReactNode` children? (Select all that apply)",
      options: ["A JSX element", "A string", "An array of elements", "`null`", "A plain object like `{ a: 1 }`"],
      answers: [0, 1, 2, 3],
      optionNotes: [null, null, null, null, "Plain objects are not renderable; React throws \"Objects are not valid as a React child\"."],
      explanation: "Elements, strings, numbers, arrays/iterables of nodes, `null`, `undefined` and booleans are renderable. Arbitrary objects are not.",
    },
    {
      id: "q-define-inside",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "A component defined inside another component's body gets a new function identity on every render, so React treats it as a different ____ and remounts it. (One word: the element field React compares.)",
      accepted: ["type"],
      explanation: "Reconciliation compares element `type`s. A new function each render is a new type, so the old subtree is unmounted and a new one mounted, losing state.",
    },
  ],

  recap: [
    "`children` is an ordinary prop filled from the JSX between a component's tags.",
    "Any prop can hold JSX, which gives components multiple named slots.",
    "Specialised components render generic ones with fixed props; React has no component inheritance.",
    "Prefer passing elements; pass components when the child must supply props.",
    "Composition removes prop drilling by creating elements where the data lives.",
    "Children created by a parent keep their identity when the wrapper re-renders on its own, enabling bail-outs.",
  ],

  flashcards: [
    { id: "fc-children", kind: "definition", front: "What is `props.children`?", back: "The content between a component's opening and closing JSX tags, delivered as a normal prop." },
    { id: "fc-slots", kind: "concept", front: "How do you give a component several named slots?", back: "Accept JSX through separate props, e.g. `header`, `sidebar`, `actions`, typed as `ReactNode`." },
    { id: "fc-specialise", kind: "concept", front: "How do you build a specialised component in React?", back: "Write a component that renders the generic one with fixed props (composition), not a subclass." },
    { id: "fc-drill", kind: "interview", front: "First alternative to Context for prop drilling?", back: "Composition: pass the finished element (`<Avatar user={user} />`) down as `children`/a slot." },
    { id: "fc-capital", kind: "mistake", front: "Rendering a component passed as a prop shows an unknown HTML tag. Why?", back: "The variable is lowercase. Assign it to a capitalised name: `const Icon = icon; <Icon />`." },
  ],

  references: [
    { label: "react.dev: Passing JSX as children", url: "https://react.dev/learn/passing-props-to-a-component#passing-jsx-as-children" },
    { label: "react.dev: Passing data deeply (alternatives to context)", url: "https://react.dev/learn/passing-data-deeply-with-context#before-you-use-context" },
    { label: "react.dev: Children API (legacy-leaning)", url: "https://react.dev/reference/react/Children" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Lifting state up                                                 */
/* -------------------------------------------------------------------------- */

const liftingStateUp: Lesson = {
  slug: "lifting-state-up",
  title: "Lifting State Up: Sharing State and a Single Source of Truth",
  level: "intermediate",
  minutes: 30,
  summary: "Coordinate sibling components by moving state to their closest common parent, deriving values instead of syncing copies, and sending changes back up through callbacks.",
  objectives: [
    "Find the closest common parent that should own shared state",
    "Convert a component from owning state to being controlled by props",
    "Derive values during render instead of synchronising duplicate state",
    "Decide when to colocate state back down for performance and clarity",
  ],
  keyConcepts: ["Lifting state", "Closest common parent", "Single source of truth", "Controlled vs uncontrolled components", "Derived state", "Inverse data flow", "State colocation"],

  what: `**Lifting state up** means moving a piece of state out of the components that display it and into their **closest common parent**, which then passes the value down as props and passes **callbacks** down so children can request changes.

After lifting, there is exactly one owner of that data: a **single source of truth**. Children that used to own their state become **controlled** components: they render whatever their props say and report events upward. A component that keeps its own state is **uncontrolled** from its parent's point of view.

The opposite move, **colocation**, pushes state down to the lowest component that needs it.`,

  why: `Data in React flows one way: from parent to child through props. Siblings cannot read each other's state. So whenever two components must stay in sync, such as:

- an accordion where opening one panel closes the others,
- a filter input and the list it filters,
- a currency converter with two linked inputs,
- a "select all" checkbox and the row checkboxes,

the state cannot live in either sibling. Teams that try to *sync* two copies with effects get flicker, extra renders and bugs where the copies disagree. Lifting state removes the duplicates: there is nothing to sync because only one value exists.`,

  how: `The recipe from react.dev has three steps:

1. **Remove state from the children.** Replace \`useState\` in each child with a prop (\`isActive\`, \`value\`).
2. **Pass hardcoded data from the common parent** to check the UI renders correctly.
3. **Add state to the common parent** and pass both the value and an event handler (\`onShow\`, \`onChange\`) to the children.

When a child's button is clicked, it calls the callback prop. That runs the parent's handler, which calls the parent's \`setState\`. React re-renders the parent, which re-renders the children with new props. Data goes *down* as props; events go *up* as callback calls (sometimes called **inverse data flow**).

Everything else that can be computed from the lifted state (the filtered list, the converted currency, "all selected?") is **derived during render**, not stored.`,

  subtopics: [
    {
      title: "Finding the closest common parent",
      body: `For each piece of state, list every component that **reads** it or **changes** it. Walk up the tree until you reach the first component that contains all of them; that is the owner. If no sensible component exists, create a new wrapper component just to hold the state.

Lifting too high (for example into \`App\`) works but causes larger re-renders and couples unrelated parts of the UI. Lift only as far as necessary.`,
    },
    {
      title: "Controlled and uncontrolled components",
      body: `This is the *component* sense of the terms (form inputs, covered in the Forms module, are a special case). A component is:

- **Uncontrolled** if it owns the information in local state; the parent cannot change it. Easy to drop in, hard to coordinate.
- **Controlled** if the important information comes from props; the parent has full control. More wiring, maximum flexibility.

Libraries often support both: \`value\`/\`onChange\` for controlled use and \`defaultValue\` for uncontrolled use.`,
      code: {
        language: "tsx",
        code: `// Uncontrolled: owns isOpen
function PanelU({ title, children }) {
  const [isOpen, setIsOpen] = useState(false);
  return <section><button onClick={() => setIsOpen(!isOpen)}>{title}</button>{isOpen && children}</section>;
}

// Controlled: parent decides isOpen
function PanelC({ title, isOpen, onToggle, children }) {
  return <section><button onClick={onToggle}>{title}</button>{isOpen && children}</section>;
}`,
      },
    },
    {
      title: "Derive, don't sync",
      body: `If a value can be calculated from props or existing state, **calculate it during render**. Storing it in its own state creates a second source of truth that must be kept in sync, usually with an effect that runs *after* the stale value has already been painted.

Common derived values: filtered or sorted lists, totals, validation errors, \`isAllSelected\`, the selected item object (store the **id**, derive the object).`,
      code: {
        language: "tsx",
        code: `// Store the minimal state...
const [items, setItems] = useState<Item[]>(initialItems);
const [selectedId, setSelectedId] = useState<string | null>(null);

// ...and derive the rest on every render
const selectedItem = items.find((i) => i.id === selectedId) ?? null;
const total = items.reduce((sum, i) => sum + i.price, 0);`,
      },
    },
    {
      title: "State colocation: moving state back down",
      body: `Lifting is not a one-way street. When only one component uses a piece of state, keep it **in that component**. Colocated state:

- re-renders a smaller subtree when it changes,
- keeps the owner's code focused,
- is deleted together with the component that uses it.

A good habit: state starts in the component that needs it, is lifted when a second component needs it, and is pushed back down when that need goes away.`,
    },
    {
      title: "Each component instance has its own state",
      body: `Two \`<Counter />\` elements rendered side by side do **not** share state; each instance gets its own. That is precisely why sharing requires lifting: identical code is not shared data. If you need two instances to show the same number, the number must come from a common parent as a prop.`,
    },
  ],

  syntax: {
    body: "The canonical accordion: the parent owns `activeIndex`; panels are controlled.",
    code: {
      language: "tsx",
      code: `import { useState, type ReactNode } from "react";

export function Accordion() {
  const [activeIndex, setActiveIndex] = useState(0); // single source of truth
  return (
    <>
      <Panel title="About" isActive={activeIndex === 0} onShow={() => setActiveIndex(0)}>
        Founded in 2015.
      </Panel>
      <Panel title="Etymology" isActive={activeIndex === 1} onShow={() => setActiveIndex(1)}>
        From the Greek for "flow".
      </Panel>
    </>
  );
}

function Panel({ title, isActive, onShow, children }: {
  title: string; isActive: boolean; onShow: () => void; children: ReactNode;
}) {
  return (
    <section>
      <h3>{title}</h3>
      {isActive ? <p>{children}</p> : <button onClick={onShow}>Show</button>}
    </section>
  );
}`,
    },
  },

  examples: [
    {
      id: "lift-model",
      title: "Modelling it: one owner, two views",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// The parent owns state; children are pure functions of props.
function createParent() {
  let query = "";
  const items = ["apple", "banana", "cherry", "grape"];

  const SearchBox = (props) => "SearchBox(value=" + JSON.stringify(props.value) + ")";
  const List = (props) => "List(" + props.items.join(",") + ")";

  function render() {
    const visible = items.filter((i) => i.includes(query)); // derived, not stored
    console.log(SearchBox({ value: query }) + " " + List({ items: visible }));
  }

  // The callback passed down to SearchBox
  function onQueryChange(next) {
    query = next;
    render(); // React would schedule a re-render of the parent
  }

  return { render, onQueryChange };
}

const parent = createParent();
parent.render();
parent.onQueryChange("an");
parent.onQueryChange("ap");`,
      expectedOutput: `SearchBox(value="") List(apple,banana,cherry,grape)
SearchBox(value="an") List(banana)
SearchBox(value="ap") List(apple,grape)`,
      explanation: "`query` exists once, in the parent. The search box displays it and reports changes through `onQueryChange`; the list receives a *derived* array. Because neither child stores its own copy, they can never disagree.",
    },
    {
      id: "sync-vs-derive",
      title: "Why syncing duplicate state goes wrong",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simulate two renders: one where "fullName" is stored and synced later
// (as an effect would do), and one where it is derived during render.
let first = "Ada", last = "Lovelace";

// Approach A: duplicate state, updated by an "effect" after painting
let storedFullName = first + " " + last;
function renderStored() { return "stored: " + storedFullName; }
function effect() { storedFullName = first + " " + last; }

// Approach B: derived during render
function renderDerived() { return "derived: " + first + " " + last; }

last = "Byron"; // a state update
console.log(renderStored());  // painted with the stale copy
console.log(renderDerived());
effect();                     // runs after paint, triggers ANOTHER render
console.log(renderStored());`,
      expectedOutput: `stored: Ada Lovelace
derived: Ada Byron
stored: Ada Byron`,
      explanation: "The stored copy is wrong for one render (the user may see it flash) and fixing it costs an extra render. The derived value is correct immediately and costs nothing to keep in sync. This is the main reason the React docs say: if you can compute it, don't put it in state.",
    },
    {
      id: "temperature",
      title: "Two linked inputs: a temperature converter",
      level: "intermediate",
      language: "tsx",
      code: `import { useState } from "react";

type Scale = "c" | "f";
const toC = (f: number) => ((f - 32) * 5) / 9;
const toF = (c: number) => (c * 9) / 5 + 32;

function convert(value: string, fn: (n: number) => number) {
  const n = Number.parseFloat(value);
  return Number.isNaN(n) ? "" : String(Math.round(fn(n) * 100) / 100);
}

export function Converter() {
  // Store the last edited input and its raw text, nothing more.
  const [state, setState] = useState<{ scale: Scale; value: string }>({ scale: "c", value: "" });

  const celsius = state.scale === "c" ? state.value : convert(state.value, toC);
  const fahrenheit = state.scale === "f" ? state.value : convert(state.value, toF);

  return (
    <>
      <TemperatureInput label="Celsius" value={celsius} onChange={(v) => setState({ scale: "c", value: v })} />
      <TemperatureInput label="Fahrenheit" value={fahrenheit} onChange={(v) => setState({ scale: "f", value: v })} />
    </>
  );
}

function TemperatureInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label>
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}`,
      explanation: "Storing both temperatures would require keeping them in sync. Instead the parent stores *which* input was edited and its raw text, and derives the other. Each `TemperatureInput` is fully controlled.",
    },
    {
      id: "select-all",
      title: "Advanced: select-all with derived checkbox state",
      level: "advanced",
      language: "tsx",
      code: `import { useState } from "react";

export function InboxList({ messages }: { messages: { id: string; subject: string }[] }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const allSelected = messages.length > 0 && selected.size === messages.length; // derived
  const someSelected = selected.size > 0 && !allSelected;                         // derived

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(messages.map((m) => m.id)));
  }

  return (
    <table>
      <thead>
        <tr>
          <th>
            <input
              type="checkbox"
              checked={allSelected}
              ref={(el) => { if (el) el.indeterminate = someSelected; }}
              onChange={toggleAll}
              aria-label="Select all"
            />
          </th>
          <th>Subject</th>
        </tr>
      </thead>
      <tbody>
        {messages.map((m) => (
          <Row key={m.id} subject={m.subject} checked={selected.has(m.id)} onToggle={() => toggle(m.id)} />
        ))}
      </tbody>
    </table>
  );
}

function Row({ subject, checked, onToggle }: { subject: string; checked: boolean; onToggle: () => void }) {
  return (
    <tr>
      <td><input type="checkbox" checked={checked} onChange={onToggle} /></td>
      <td>{subject}</td>
    </tr>
  );
}`,
      explanation: "The header and every row share the selection, so it lives in their common parent. The header's checked and indeterminate states are *derived* from the set size. Rows are controlled and report toggles upward. A new `Set` is created on every change, because mutating the existing one would not trigger a re-render (see Immutable state updates).",
    },
    {
      id: "colocate",
      title: "Real-world: colocating hover state to shrink re-renders",
      level: "real-world",
      language: "tsx",
      code: `// BEFORE: hover state lifted into a large dashboard re-renders every chart on mouse move
function DashboardBefore() {
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);
  return (
    <>
      <RevenueChart />      {/* re-renders on every hover, for no reason */}
      <SignupsChart />
      <OrdersTable hoveredRow={hoveredRow} onHover={setHoveredRow} />
    </>
  );
}

// AFTER: only OrdersTable cares, so the state lives there
function DashboardAfter() {
  return (
    <>
      <RevenueChart />
      <SignupsChart />
      <OrdersTable />
    </>
  );
}

function OrdersTable() {
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);
  /* …rows call setHoveredRow on mouse enter… */
  return null;
}`,
      explanation: "Lifting is for *shared* state. Hover state that only one subtree reads belongs in that subtree. Moving it down means a mouse move re-renders only the table instead of the whole dashboard, without any memoisation.",
    },
  ],

  visualization: {
    id: "react-props-flow",
    caption: "Change the shared value in the parent and watch both children receive new props. Then trigger an event in a child and follow the callback travelling up to the owner, which re-renders and sends the new value back down.",
  },

  internals: `### What actually happens on a lifted update

1. The child calls \`onChange(next)\`, a function created in the parent's render that closes over the parent's \`setState\`.
2. \`setState\` enqueues an update on the **parent's** fiber (its internal node in React's tree) and schedules a render.
3. React re-runs the parent component, producing new elements for each child with new props.
4. Reconciliation compares new and old props for each child. By default React re-renders **every child** of a re-rendering component, whether or not its props changed; \`memo\` (part B) can skip children whose props are shallow-equal.
5. Only DOM nodes whose attributes or text changed are updated in the commit phase.

### Why the owner's position matters

The cost of a state update is roughly the size of the subtree under the owning component. Lifting state higher than necessary widens that subtree. That is the performance argument for colocation, and the reason React's own guidance is "keep state as close to where it's used as possible, and lift only when needed".

### State is tied to tree position

React stores state on the fiber at a particular position in the tree, not in the component function. Two \`<Panel>\` elements are two fibers with separate state. Lifting moves the state to a different fiber (the parent) so a single value can feed several positions.`,

  mistakes: [
    {
      title: "Keeping a copy of a prop in state",
      explanation: "Initialising state from a prop creates a second source of truth: later changes to the prop are ignored, because the initial value is only used on the first render. Read the prop directly, or name it `initialX` if you truly want it to be only an initial value.",
      wrong: {
        language: "tsx",
        code: `function Price({ amount }: { amount: number }) {
  const [value] = useState(amount); // never updates when amount changes
  return <span>{value}</span>;
}`,
      },
      right: {
        language: "tsx",
        code: `function Price({ amount }: { amount: number }) {
  return <span>{amount}</span>;
}`,
      },
    },
    {
      title: "Syncing sibling state with effects",
      explanation: "Using an effect to copy one component's state into another causes an extra render and a frame where the two disagree. Lift the state to the common parent and pass it down.",
      wrong: {
        language: "tsx",
        code: `function Filters({ onChange }) {
  const [q, setQ] = useState("");
  useEffect(() => { onChange(q); }, [q, onChange]); // notifies parent after paint
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}`,
      },
      right: {
        language: "tsx",
        code: `function Filters({ q, onChange }) {
  return <input value={q} onChange={(e) => onChange(e.target.value)} />;
}`,
      },
    },
    {
      title: "Storing the selected object instead of its id",
      explanation: "If you store the selected item object and the list is edited, the stored copy goes stale. Store the id and derive the object from the list during render.",
      wrong: { language: "tsx", code: `const [selected, setSelected] = useState(items[0]); // stale after items change` },
      right: { language: "tsx", code: `const [selectedId, setSelectedId] = useState(items[0].id);\nconst selected = items.find((i) => i.id === selectedId);` },
    },
  ],

  bestPractices: [
    "Give every piece of state exactly one owner: the closest common parent of all its readers and writers.",
    "Store the minimum state and derive everything else during render.",
    "Store ids, not copies of objects, for selections.",
    "Name callback props after events (`onSelect`, `onChange`) and handler functions `handleX` inside the owner.",
    "Colocate state that only one component uses; lift it only when a second component needs it.",
    "Support both `value` and `defaultValue` in reusable components when callers may want either mode.",
  ],

  interview: [
    {
      question: "What does 'lifting state up' mean and when do you do it?",
      answer: "Moving state from child components to their closest common parent so the parent can pass the value down as props and pass callbacks for changes. You do it when two or more components need to read or modify the same data, because siblings cannot access each other's state and duplicating it leads to inconsistencies.",
      level: "beginner",
    },
    {
      question: "What is the difference between a controlled and an uncontrolled component in general (not just inputs)?",
      answer: "A controlled component gets its important values from props and reports changes through callbacks, so its parent fully controls it. An uncontrolled component keeps that information in local state, which is simpler to use but cannot be coordinated by the parent. Reusable components often support both with `value`/`onChange` and `defaultValue`.",
      level: "intermediate",
    },
    {
      question: "Why is derived state preferred over syncing state with useEffect?",
      answer: "An effect runs after the commit, so the UI is first painted with the stale copy, then the effect sets state and triggers a second render. Deriving during render gives the correct value in the first pass, removes a source of truth that can drift, and avoids the extra render.",
      level: "intermediate",
    },
    {
      question: "What are the performance trade-offs of lifting state?",
      answer: "A state change re-renders the owner and, by default, all its descendants. Lifting state higher than needed increases that subtree. The fix is colocation (moving state down), splitting components so fast-changing state lives in a small subtree, or memoising expensive children.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "accordion-reducer",
      title: "Accordion logic owned by the parent",
      difficulty: "easy",
      language: "javascript",
      prompt: "Model an accordion parent. Write `renderAccordion(titles, activeIndex)` returning an array of strings: the active panel as `\"▼ Title\"`, the others as `\"▶ Title\"`. Then write `clickPanel(activeIndex, clicked)` returning the next `activeIndex`: clicking the already-active panel collapses all panels (returns `-1`); clicking another panel activates it.",
      requirements: ["Exactly one panel (or none) is open", "Clicking the open panel closes it (-1)", "Pure functions, no global state"],
      starter: `function renderAccordion(titles, activeIndex) {
  return titles.map((t) => "▶ " + t);
}

function clickPanel(activeIndex, clicked) {
  return clicked;
}
`,
      hints: [
        "In `renderAccordion`, map with the index and compare `i === activeIndex`.",
        "In `clickPanel`, return `clicked === activeIndex ? -1 : clicked`.",
      ],
      tests: [
        { description: "second panel open", call: "renderAccordion([\"A\", \"B\", \"C\"], 1)", expected: ["▶ A", "▼ B", "▶ C"] },
        { description: "clicking another panel", call: "clickPanel(0, 2)", expected: 2 },
        { description: "clicking the open panel collapses", call: "clickPanel(2, 2)", expected: -1 },
        { description: "all closed", call: "renderAccordion([\"A\", \"B\"], -1)", expected: ["▶ A", "▶ B"], hidden: true },
      ],
      solution: `function renderAccordion(titles, activeIndex) {
  return titles.map((t, i) => (i === activeIndex ? "▼ " : "▶ ") + t);
}

function clickPanel(activeIndex, clicked) {
  return clicked === activeIndex ? -1 : clicked;
}`,
      explanation: "The panels are pure functions of `activeIndex`; the transition lives in one function owned by the parent. Because there is only one `activeIndex`, it is impossible for two panels to be open at once.",
    },
    {
      kind: "code",
      id: "derive-cart",
      title: "Derive cart summary instead of storing it",
      difficulty: "medium",
      language: "javascript",
      prompt: "A cart owner stores only `items` (`{ id, price, qty }`) and `selectedId`. Write `deriveCart(items, selectedId)` that returns `{ count, total, selected }` where `count` is the total quantity, `total` is the sum of `price * qty` rounded to 2 decimals, and `selected` is the matching item or `null`.",
      requirements: ["Do not mutate `items`", "`total` rounded with `Math.round(x * 100) / 100`", "`selected` is `null` when not found"],
      starter: `function deriveCart(items, selectedId) {
  return { count: 0, total: 0, selected: null };
}
`,
      hints: [
        "Use `reduce` twice, or once with an accumulator object.",
        "`items.find((i) => i.id === selectedId) ?? null` gives `selected`.",
      ],
      tests: [
        {
          description: "two items, one selected",
          call: "deriveCart([{ id: 'a', price: 2.5, qty: 2 }, { id: 'b', price: 1.1, qty: 3 }], 'b')",
          expected: { count: 5, total: 8.3, selected: { id: "b", price: 1.1, qty: 3 } },
        },
        { description: "empty cart", call: "deriveCart([], 'x')", expected: { count: 0, total: 0, selected: null } },
        {
          description: "missing selection",
          call: "deriveCart([{ id: 'a', price: 0.1, qty: 3 }], 'z')",
          expected: { count: 3, total: 0.3, selected: null },
          hidden: true,
        },
      ],
      solution: `function deriveCart(items, selectedId) {
  const count = items.reduce((sum, i) => sum + i.qty, 0);
  const rawTotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const total = Math.round(rawTotal * 100) / 100;
  const selected = items.find((i) => i.id === selectedId) ?? null;
  return { count, total, selected };
}`,
      explanation: "Everything in the summary is computable from `items` and `selectedId`, so none of it is state. Calling this function during render keeps count, total and selection consistent with the list at all times; rounding handles floating-point noise like `0.30000000000000004`.",
    },
    {
      kind: "self-check",
      id: "find-owner",
      title: "Decide where state lives",
      difficulty: "medium",
      language: "text",
      prompt: `A product page has this tree:

\`\`\`text
ProductPage
├── Gallery          (shows the image for the selected colour)
├── ProductInfo
│   ├── ColourPicker (changes the selected colour)
│   └── SizePicker   (changes the selected size)
└── AddToCartButton  (needs colour and size; disabled until both chosen)
\`\`\`

Decide which component owns \`selectedColour\` and \`selectedSize\`, what is derived, and which callbacks are passed where.`,
      requirements: ["Name the owner of each piece of state", "List derived values", "List callback props"],
      hints: ["List the readers and writers of each value.", "Gallery reads colour; ColourPicker writes it; AddToCartButton reads both."],
      checklist: [
        "`selectedColour` and `selectedSize` live in `ProductPage` (the closest common parent of Gallery, the pickers and the button)",
        "`ColourPicker` receives `value` + `onChange`; `SizePicker` the same",
        "The gallery image and `canAddToCart` are derived during render, not stored",
        "`ProductInfo` either forwards the props or receives the pickers as `children` (composition)",
      ],
      solution: `ProductPage owns selectedColour and selectedSize.
- Gallery: image={imagesByColour[selectedColour]}
- ColourPicker: value={selectedColour} onChange={setSelectedColour}
- SizePicker: value={selectedSize} onChange={setSelectedSize}
- AddToCartButton: disabled={!selectedColour || !selectedSize}
ProductInfo can avoid forwarding by rendering {children}, with ProductPage passing <ColourPicker …/> and <SizePicker …/> as children.`,
      explanation: "Colour is read by Gallery and AddToCartButton and written by ColourPicker; the first component containing all three is ProductPage. Size follows the same reasoning. Combining lifting with composition keeps ProductInfo free of the state.",
    },
  ],

  quiz: [
    {
      id: "q-common-parent",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "`SearchBar` and `ResultsList` are siblings under `SearchPage`. Both need the current query. Where should the query state live?",
      options: ["In `SearchBar`", "In `ResultsList`", "In `SearchPage`", "In both, kept in sync with an effect"],
      answer: 2,
      explanation: "`SearchPage` is the closest common parent of everything that reads or writes the query.",
    },
    {
      id: "q-initial-prop",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "The parent changes `color` from \"red\" to \"blue\". What does `Badge` show?",
      code: { language: "tsx", code: `function Badge({ color }) {\n  const [c] = useState(color);\n  return <span>{c}</span>;\n}` },
      options: ["blue", "red", "Nothing: it throws", "It alternates"],
      answer: 1,
      explanation: "The argument to `useState` is only used on the first render. The state keeps \"red\" forever. Read `color` directly instead.",
    },
    {
      id: "q-derived",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If a value can be computed from existing props and state, it should still be stored in its own state so it is not recalculated.",
      answer: false,
      explanation: "Compute it during render. Storing it creates a duplicate source of truth. If the calculation is genuinely expensive, use `useMemo` rather than state.",
    },
    {
      id: "q-two-counters",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "You click the first counter twice. What do the two counters show?",
      code: { language: "tsx", code: `function Counter() {\n  const [n, setN] = useState(0);\n  return <button onClick={() => setN(n + 1)}>{n}</button>;\n}\nfunction App() { return <><Counter /><Counter /></>; }` },
      options: ["2 and 2", "2 and 0", "1 and 1", "0 and 0"],
      answer: 1,
      explanation: "Each component instance has its own state. To share, lift `n` into `App`.",
    },
    {
      id: "q-colocation",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are benefits of colocating state in the lowest component that uses it? (Select all that apply)",
      options: ["Smaller subtrees re-render on change", "The state is removed together with the component", "It allows siblings to read it", "The owner component stays simpler"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Siblings can only share state that is lifted to a common parent.", null],
      explanation: "Colocation shrinks re-render scope and keeps code local; sharing requires the opposite move, lifting.",
    },
    {
      id: "q-inverse",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Children request changes to lifted state by calling a function received through props. Such a prop is commonly called a ____ prop. (One word.)",
      accepted: ["callback", "handler", "event"],
      explanation: "Callback (event handler) props like `onChange` let data flow down and events flow up.",
    },
  ],

  recap: [
    "Shared state lives in the closest common parent; that owner passes values down and callbacks down.",
    "There must be a single source of truth for each piece of data.",
    "Controlled components take values from props; uncontrolled components own local state.",
    "Derive values during render instead of syncing copies with effects.",
    "Store ids, not object copies, for selections.",
    "Colocate state that only one component needs, to keep re-renders small.",
  ],

  flashcards: [
    { id: "fc-lift", kind: "definition", front: "Lifting state up", back: "Moving state to the closest common parent of all components that read or write it, then passing value + callback down." },
    { id: "fc-sot", kind: "concept", front: "Single source of truth", back: "Each piece of data has exactly one owner; everyone else receives it as props or derives from it." },
    { id: "fc-derive", kind: "mistake", front: "`useEffect(() => setFullName(first + ' ' + last), [first, last])` — what's wrong?", back: "Redundant state synced after paint. Compute `const fullName = first + ' ' + last` during render." },
    { id: "fc-colocate", kind: "concept", front: "State colocation", back: "Keeping state in the lowest component that uses it, so updates re-render the smallest subtree." },
    { id: "fc-controlled", kind: "interview", front: "Controlled vs uncontrolled component?", back: "Controlled: driven by props + callbacks from the parent. Uncontrolled: owns its state locally." },
  ],

  references: [
    { label: "react.dev: Sharing state between components", url: "https://react.dev/learn/sharing-state-between-components" },
    { label: "react.dev: Choosing the state structure", url: "https://react.dev/learn/choosing-the-state-structure" },
    { label: "react.dev: You might not need an effect", url: "https://react.dev/learn/you-might-not-need-an-effect" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const compositionAndDataFlow: Module = {
  slug: "composition-and-data-flow",
  title: "Composition, Lifting State and Context",
  level: "intermediate",
  introduction: `Once you can build individual components, the next challenge is making them work together. This module covers the three tools React gives you for structuring data flow across a tree: **composition** (passing UI through \`children\` and slots), **lifting state** to a common parent so siblings stay in sync, and **Context** for values needed at many depths. You will learn not only how each works but in which order to reach for them: props first, then composition, then context.`,
  objectives: [
    "Design reusable components with `children` and named slot props",
    "Lift shared state to the closest common parent and derive values during render",
    "Provide and consume context with React 19 APIs",
    "Predict and control re-renders caused by state placement and context values",
  ],
  lessons: [componentComposition, liftingStateUp, contextApi],
  quiz: [
    {
      id: "m6-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A deep component needs `user`, which lives three levels up. Following react.dev's guidance, what do you try first, second and third?",
      options: [
        "Context, then Redux, then props",
        "Props, then composition (pass elements as children), then context",
        "Global variables, then props, then context",
        "Composition, then context, then props",
      ],
      answer: 1,
      explanation: "Explicit props are easiest to follow; composition often removes the intermediate dependencies; context is for values needed at many depths.",
    },
    {
      id: "m6-children-identity",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "When a wrapper component re-renders because of its own state, elements it received as `children` from its parent are the same objects as in the previous render.",
      answer: true,
      explanation: "They were created during the parent's render, which did not re-run. React can therefore bail out of those subtrees.",
    },
    {
      id: "m6-sot",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Two sibling filter panels each keep their own `selectedCategory` state and try to sync with effects. Users sometimes see them disagree for a frame. Best fix?",
      options: ["Add more effects", "Lift `selectedCategory` to the common parent and pass it down", "Use `setTimeout` to delay the sync", "Store it in a ref"],
      answer: 1,
      explanation: "One owner, one value: nothing to sync, nothing to disagree.",
    },
    {
      id: "m6-context-default",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does the consumer read?",
      code: { language: "tsx", code: `const Ctx = createContext("fallback");\n<Ctx value={undefined}><Consumer /></Ctx>` },
      options: ["fallback", "undefined", "null", "An error"],
      answer: 1,
      explanation: "A provider exists, so its value (`undefined`) is used. The default only applies with no provider.",
    },
    {
      id: "m6-dispatch-context",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Why put `dispatch` from `useReducer` in a separate context from the state?",
      options: [
        "`dispatch` cannot be stored in the same object as state",
        "`dispatch` has a stable identity, so components that only dispatch never re-render on state changes",
        "React requires one context per hook",
        "It makes `dispatch` synchronous",
      ],
      answer: 1,
      explanation: "Consumers re-render when their context value changes. A dispatch-only context never changes, isolating action-sending components from state updates.",
    },
    {
      id: "m6-slot",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The TypeScript type usually used for `children` and slot props is `React.____`.",
      accepted: ["ReactNode", "React.ReactNode"],
      explanation: "`ReactNode` covers elements, strings, numbers, arrays, null, undefined and booleans.",
    },
  ],
  assignment: {
    title: "Build a themed dashboard shell with shared filters",
    brief: "Create a small dashboard with an `AppShell` (header, sidebar and main slots), a date-range filter in the header that drives two widgets in the main area, and a theme toggle available anywhere in the tree.",
    requirements: [
      "`AppShell` exposes `header`, `sidebar` and `children` slots and has no knowledge of filters or users",
      "The selected date range is lifted to the closest common parent of the filter and the widgets; widget data is derived from it during render",
      "A `ThemeProvider` built with React 19 `<Context value>` syntax and a guarded `useTheme` hook",
      "The provider value is memoised; theme state and the toggle function are exposed",
      "At least one component reads context with `use()` after an early return",
    ],
    acceptanceCriteria: [
      "Changing the date range updates both widgets in the same render with no effects used for syncing",
      "No component forwards a prop it does not use (verify by reading each component's props)",
      "Using `useTheme` outside the provider throws a clear error message",
      "React DevTools Profiler shows widgets do not re-render when only the theme toggles (if they don't read theme)",
    ],
    stretchGoals: [
      "Split state and dispatch into two contexts backed by `useReducer`",
      "Support both controlled (`value`/`onChange`) and uncontrolled (`defaultValue`) modes for the date filter",
    ],
  },
  summary: [
    "Composition passes UI through `children` and slot props; specialisation replaces inheritance.",
    "Shared state belongs to the closest common parent; derive everything else during render.",
    "Colocate state that only one component uses to keep re-renders small.",
    "Context delivers values to any depth; consumers re-render when the value's identity changes.",
    "Reach for props, then composition, then context, then an external store.",
  ],
};

export default compositionAndDataFlow;
