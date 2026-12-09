import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: Portals                                                            */
/* -------------------------------------------------------------------------- */

const portals: Lesson = {
  slug: "portals",
  title: "Portals: Rendering Outside the Parent DOM Node",
  level: "advanced",
  minutes: 30,
  summary: "Render modals, tooltips and toasts into a different DOM container with createPortal while keeping them part of the React tree for context, state and events.",
  objectives: [
    "Render a subtree into another DOM node with `createPortal`",
    "Explain why events from a portal bubble through the React tree, not the DOM tree",
    "Build an accessible modal: focus management, Escape to close, inert background",
    "Know the server-rendering and stacking-context caveats of portals",
  ],
  keyConcepts: ["createPortal", "Portal container", "React tree vs DOM tree", "Synthetic event propagation", "Focus trap", "Stacking context", "Native <dialog>"],

  what: `A **portal** lets a component render part of its output into a DOM node that lives **somewhere else in the document**, for example directly under \`<body>\`, instead of inside its parent's DOM element.

\`\`\`tsx
createPortal(children, domNode, key?)
\`\`\`

The portal content is still a normal child in the **React tree**: it reads the same context, its state belongs to the component that rendered it, and React events from inside it bubble up to its React ancestors. Only the **physical DOM placement** changes.`,

  why: `Some UI must visually escape its container:

- **Modals and dialogs** need to sit above everything else, but a parent with \`overflow: hidden\`, \`transform\` or a low \`z-index\` would clip or bury them.
- **Tooltips, popovers and dropdown menus** must not be cut off by a scrolling card.
- **Toasts** are triggered deep in the tree but displayed in a fixed region of the screen.

Without portals you would lift that UI to the app root and pass state and callbacks down manually, or fight CSS stacking contexts. Portals let the component that owns the state also own the markup, while the DOM lands where CSS needs it.`,

  how: `When React reconciles a portal element it creates a special **HostPortal** fiber. During the commit phase, the host children of that fiber are appended to the portal's **container node** instead of to the nearest parent DOM node.

Everything else is unchanged:

1. **Context** is read by walking up the *fiber* tree, so providers above the portal are visible inside it.
2. **State and effects** belong to the component that called \`createPortal\`; unmounting it removes the portal content.
3. **Events:** React attaches listeners at the root container (since React 17) and also to each portal container. When an event fires, React computes the propagation path from the **fiber tree**, so an \`onClick\` on a React ancestor of the portal runs even though, in the DOM, the modal is not inside that ancestor.`,

  subtopics: [
    {
      title: "createPortal basics",
      body: `\`createPortal\` is imported from \`react-dom\` (not \`react\`). It returns a React node you can render anywhere in JSX. The target \`domNode\` must already exist when the portal renders; a common pattern is a dedicated \`<div id="modal-root">\` in \`index.html\`, or simply \`document.body\`.

The optional third argument is a \`key\`, used when you render a list of portals.`,
      code: {
        language: "tsx",
        code: `import { createPortal } from "react-dom";

function Toast({ message }: { message: string }) {
  return createPortal(
    <div role="status" className="toast">{message}</div>,
    document.getElementById("toast-root")!,
  );
}`,
      },
    },
    {
      title: "Events bubble through the React tree",
      body: `A click inside a portaled modal triggers \`onClick\` handlers on the modal's **React** ancestors, even if those ancestors are in a completely different DOM branch. This is useful (a parent can observe interactions in its child modal) but surprising: a "click outside to close" handler on a wrapper may fire for clicks *inside* the modal.

Native listeners added with \`addEventListener\` still follow the **DOM** tree. Mixing the two models is a common source of bugs; call \`e.stopPropagation()\` inside the portal if the React-tree bubbling is unwanted.`,
    },
    {
      title: "Modals, tooltips and positioning",
      body: `A modal portal usually renders a full-screen overlay plus a dialog box, so positioning is simple (\`position: fixed\`). Tooltips and popovers are harder: the portal content is no longer next to its trigger in the DOM, so you measure the trigger with \`getBoundingClientRect()\` in a layout effect and position the floating element with \`position: fixed\` or \`absolute\` coordinates. Libraries such as Floating UI handle flipping and collision detection.

> [!TIP]
> The native \`<dialog>\` element with \`showModal()\` renders in the browser's **top layer**, which also escapes \`overflow\` and \`z-index\` problems and gives you a focus trap and Escape handling for free. In many apps it removes the need for a portal for modals.`,
    },
    {
      title: "Focus management and accessibility",
      body: `Moving markup in the DOM moves it in the **accessibility tree** too, so you must restore the relationships the user would expect:

- Give the dialog \`role="dialog"\`, \`aria-modal="true"\` and \`aria-labelledby\` pointing at its title.
- Move focus into the dialog when it opens and **restore focus** to the trigger when it closes.
- **Trap Tab** inside the dialog and close on **Escape**.
- Make the background inert (the \`inert\` attribute on the app root) so screen readers and Tab cannot reach it.`,
    },
    {
      title: "Server rendering and portals",
      body: `During server rendering there is no \`document\`, so calling \`document.body\` during render throws. Portals are therefore rendered **only on the client**: guard with a mounted flag set in \`useEffect\`, so the first client render matches the server HTML (no portal) and the portal appears after hydration. In Next.js App Router, portal components must be Client Components (\`"use client"\`).`,
      code: {
        language: "tsx",
        code: `"use client";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function ClientPortal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? createPortal(children, document.body) : null;
}`,
      },
    },
  ],

  syntax: {
    body: "`createPortal(children, domNode, key?)` returns a React node. Render it from any component; React places its DOM output inside `domNode`.",
    code: {
      language: "tsx",
      code: `import { createPortal } from "react-dom";

function Modal({ open, onClose, children }: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body,
  );
}`,
    },
  },

  examples: [
    {
      id: "portal-modal",
      title: "A modal that escapes overflow: hidden",
      level: "basic",
      language: "tsx",
      code: `function ProductCard() {
  const [open, setOpen] = useState(false);
  return (
    // overflow: hidden would clip an inline modal
    <div className="card" style={{ overflow: "hidden" }}>
      <button onClick={() => setOpen(true)}>Details</button>
      {open && createPortal(
        <div className="overlay">
          <div role="dialog" aria-modal="true" aria-labelledby="title">
            <h2 id="title">Details</h2>
            <button onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}`,
      explanation: "The `open` state lives in `ProductCard`, and the JSX for the dialog is written next to the button that opens it. In the DOM the overlay is appended to `<body>`, so the card's `overflow: hidden` cannot clip it. Unmounting `ProductCard` also removes the dialog.",
    },
    {
      id: "portal-bubbling-model",
      title: "Modelling React-tree vs DOM-tree propagation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each node knows its React parent and its DOM parent.
// A portal makes these differ.
const nodes = {
  body:    { reactParent: null,    domParent: null },
  app:     { reactParent: null,    domParent: "body" },
  card:    { reactParent: "app",   domParent: "app" },
  dialog:  { reactParent: "card",  domParent: "body" }, // portaled to <body>
  saveBtn: { reactParent: "dialog", domParent: "dialog" },
};

function path(start, parentKey) {
  const result = [];
  for (let id = start; id; id = nodes[id][parentKey]) result.push(id);
  return result;
}

console.log("React onClick path:", path("saveBtn", "reactParent").join(" -> "));
console.log("Native DOM path:   ", path("saveBtn", "domParent").join(" -> "));`,
      expectedOutput: `React onClick path: saveBtn -> dialog -> card -> app
Native DOM path:    saveBtn -> dialog -> body`,
      explanation: "React computes synthetic event propagation from the fiber tree, so a click on the save button reaches `card` and `app` handlers. A native listener follows the DOM, where the dialog sits under `<body>` and never passes through `card`. That difference is exactly why a React `onClick` on the card fires for clicks inside its portaled dialog.",
    },
    {
      id: "portal-context",
      title: "Context flows into portals",
      level: "intermediate",
      language: "tsx",
      code: `const ThemeContext = createContext("light");

function App() {
  return (
    <ThemeContext value="dark">
      <Toolbar />
    </ThemeContext>
  );
}

function Toolbar() {
  return createPortal(<ThemedTooltip />, document.body);
}

function ThemedTooltip() {
  const theme = use(ThemeContext); // "dark": read through the fiber tree
  return <div className={"tooltip " + theme}>Saved</div>;
}`,
      explanation: "React 19 lets you render `<ThemeContext>` directly as a provider. Even though the tooltip's DOM is under `<body>`, outside the provider's DOM, it still receives `\"dark\"`, because context lookup walks the fiber tree, not the DOM.",
    },
    {
      id: "portal-accessible-dialog",
      title: "Real-world: accessible modal with focus restore and Escape",
      level: "real-world",
      language: "tsx",
      code: `function Dialog({ title, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();                    // move focus in
    const appRoot = document.getElementById("root")!;
    appRoot.inert = true;                          // hide background from AT and Tab

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      appRoot.inert = false;
      previouslyFocused?.focus();                  // restore focus on close
    };
  }, [onClose]);

  return createPortal(
    <div className="overlay">
      <div ref={dialogRef} role="dialog" aria-modal="true"
           aria-labelledby="dialog-title" tabIndex={-1}>
        <h2 id="dialog-title">{title}</h2>
        {children}
      </div>
    </div>,
    document.getElementById("modal-root")!,
  );
}`,
      explanation: "The portal target `#modal-root` is a sibling of `#root`, so marking `#root` as `inert` disables the whole background without affecting the dialog. The effect moves focus in on open and restores it on close; the cleanup runs on unmount. Production libraries (Radix, React Aria) add a full Tab-cycling focus trap and scroll locking.",
    },
  ],

  internals: `### How React commits a portal

- \`createPortal\` returns an object with \`$$typeof: REACT_PORTAL_TYPE\`, the children, the \`containerInfo\` (your DOM node) and an optional key.
- The reconciler turns it into a fiber with tag **HostPortal**. When the commit phase inserts host nodes, it looks for the nearest host parent; a HostPortal fiber *is* a host parent, whose DOM node is \`containerInfo\`. That is the only place where portal behaviour differs.
- Because the fiber's \`return\` pointer still points at the component that rendered it, context propagation, error boundaries and Suspense boundaries all see the portal as a normal descendant.

### Events

Since React 17 React listens on the **root container** instead of \`document\`. When a portal mounts, React also calls \`listenToAllSupportedEvents(container)\` on the portal container. When a native event arrives, React finds the fiber for \`event.target\` and collects listeners by walking \`fiber.return\`, which is why propagation follows the React tree.

> [!NOTE]
> Before React 17, React attached all listeners to \`document\`. Portal bubbling through the React tree worked the same way, but \`e.stopPropagation()\` in React could not stop native listeners on \`document\`.`,

  mistakes: [
    {
      title: "\"Click outside\" handlers firing for clicks inside the portal",
      explanation: "A parent `onClick` that closes a menu will also receive clicks from inside the menu's portal, because synthetic events bubble through the React tree. Stop propagation inside the portal, or compare against the portal's DOM node with `contains()` in a native listener.",
      wrong: { language: "tsx", code: `<div onClick={closeMenu}>\n  <Trigger />\n  {open && createPortal(<Menu />, document.body)} {/* clicks in Menu also close it */}\n</div>` },
      right: { language: "tsx", code: `<div onClick={closeMenu}>\n  <Trigger />\n  {open && createPortal(\n    <div onClick={(e) => e.stopPropagation()}><Menu /></div>,\n    document.body,\n  )}\n</div>` },
    },
    {
      title: "Accessing document during server rendering",
      explanation: "`document.body` does not exist on the server. Rendering a portal during SSR crashes, and rendering it only on the client during the first render causes a hydration mismatch. Render portals after mount.",
      wrong: { language: "tsx", code: `function Modal() {\n  return createPortal(<Dialog />, document.body); // ReferenceError on the server\n}` },
      right: { language: "tsx", code: `function Modal() {\n  const [mounted, setMounted] = useState(false);\n  useEffect(() => setMounted(true), []);\n  return mounted ? createPortal(<Dialog />, document.body) : null;\n}` },
    },
    {
      title: "Forgetting focus and screen-reader semantics",
      explanation: "A portal moves markup to the end of `<body>`. Keyboard users who tab past the trigger never reach the dialog, and screen readers keep reading the background. Move focus in, trap it, restore it on close, and mark the background `inert`.",
    },
  ],

  bestPractices: [
    "Consider the native `<dialog>` element with `showModal()` first: it uses the browser top layer and handles focus and Escape.",
    "Use a dedicated container (`#modal-root`) that is a sibling of the app root, so the background can be marked `inert` without hiding the dialog.",
    "Always restore focus to the element that opened a dialog or popover.",
    "Keep state that controls the portal in the component that owns the trigger; portals do not require global state.",
    "Use a battle-tested primitive library (Radix UI, React Aria, Headless UI) for complex popovers and menus instead of hand-rolling positioning and focus traps.",
  ],

  interview: [
    {
      question: "What is a portal and when would you use one?",
      answer: "`createPortal(children, domNode)` renders children into a different DOM node while keeping them in the same position of the React tree. It is used for modals, tooltips, popovers and toasts that must escape a parent's `overflow`, `z-index` or `transform` stacking context.",
      level: "intermediate",
    },
    {
      question: "An onClick on a parent fires when you click inside a modal rendered through a portal into document.body. Why?",
      answer: "React's synthetic events propagate along the fiber (React) tree, not the DOM tree. The modal is a React child of the parent, so the click bubbles to it. Native listeners would not see it, because in the DOM the modal is under `<body>`.",
      level: "advanced",
    },
    {
      question: "Does context work inside a portal?",
      answer: "Yes. Context is resolved by walking up the fiber tree, and the portal's fiber is a child of the component that created it. The DOM location is irrelevant.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "focus-trap-index",
      title: "Compute the next focus target in a trap",
      difficulty: "easy",
      language: "javascript",
      prompt: "A modal's focus trap keeps Tab inside the dialog. Write `nextFocusIndex(current, count, shiftKey)` that returns the index of the element to focus next among `count` focusable elements. Tab (`shiftKey === false`) moves forward and wraps from the last to the first; Shift+Tab moves backward and wraps from the first to the last. If `count` is 0, return -1. If `current` is -1 (focus is on the dialog itself), Tab goes to 0 and Shift+Tab goes to the last element.",
      requirements: ["Wrap around in both directions", "Handle `count === 0`", "Handle `current === -1`"],
      input: "nextFocusIndex(2, 3, false)",
      expectedOutput: "0",
      starter: `function nextFocusIndex(current, count, shiftKey) {
  // Return the index to focus next.
  return current + 1;
}
`,
      hints: [
        "Moving forward is `current + 1`, backward is `current - 1`; both need wrapping.",
        "Use `(i + count) % count` to wrap negative and overflowing indexes.",
        "Handle `count === 0` and `current === -1` before the general case.",
      ],
      tests: [
        { description: "Tab from last wraps to first", call: "nextFocusIndex(2, 3, false)", expected: 0 },
        { description: "Shift+Tab from first wraps to last", call: "nextFocusIndex(0, 3, true)", expected: 2 },
        { description: "Tab moves forward", call: "nextFocusIndex(0, 3, false)", expected: 1 },
        { description: "no focusable elements", call: "nextFocusIndex(-1, 0, false)", expected: -1 },
        { description: "from dialog, Shift+Tab goes to last", call: "nextFocusIndex(-1, 4, true)", expected: 3, hidden: true },
        { description: "from dialog, Tab goes to first", call: "nextFocusIndex(-1, 4, false)", expected: 0, hidden: true },
      ],
      solution: `function nextFocusIndex(current, count, shiftKey) {
  if (count === 0) return -1;
  if (current === -1) return shiftKey ? count - 1 : 0;
  const step = shiftKey ? -1 : 1;
  return (current + step + count) % count;
}`,
      explanation: "Adding `count` before the modulo keeps the value non-negative when stepping backwards from 0. In a real trap you collect focusable elements with `querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex=\"-1\"])')`, call this on Tab keydown, `preventDefault()` and focus the element at the returned index.",
    },
    {
      kind: "code",
      id: "react-event-path",
      title: "Synthetic vs native propagation paths",
      difficulty: "medium",
      language: "javascript",
      prompt: `You are given a map of nodes. Each node has a \`parent\` (its React parent) and, optionally, a \`portalTo\` field meaning "this node is rendered through a portal into the DOM node with this id". Without a portal, a node's DOM parent equals its React parent.

Write \`propagationPaths(nodes, targetId)\` returning \`{ react: string[], dom: string[] }\`: the list of node ids an event visits from the target upwards, following React parents for \`react\` and DOM parents for \`dom\`.`,
      requirements: ["Both paths start with the target id", "React path follows `parent`", "DOM path follows `portalTo` when present, else `parent`"],
      input: `propagationPaths({ root: { parent: null }, page: { parent: "root" }, modal: { parent: "page", portalTo: "root" }, btn: { parent: "modal" } }, "btn")`,
      expectedOutput: `{ react: ['btn', 'modal', 'page', 'root'], dom: ['btn', 'modal', 'root'] }`,
      starter: `function propagationPaths(nodes, targetId) {
  const react = [];
  const dom = [];
  // Walk upwards from targetId twice.
  return { react, dom };
}
`,
      hints: [
        "Write a loop `for (let id = targetId; id; id = next(id))` that pushes each id.",
        "For the React path, `next(id)` is `nodes[id].parent`.",
        "For the DOM path, `next(id)` is `nodes[id].portalTo ?? nodes[id].parent`.",
      ],
      tests: [
        {
          description: "portal changes the DOM path only",
          call: `propagationPaths({ root: { parent: null }, page: { parent: "root" }, modal: { parent: "page", portalTo: "root" }, btn: { parent: "modal" } }, "btn")`,
          expected: { react: ["btn", "modal", "page", "root"], dom: ["btn", "modal", "root"] },
        },
        {
          description: "no portal: both paths are equal",
          call: `propagationPaths({ a: { parent: null }, b: { parent: "a" } }, "b")`,
          expected: { react: ["b", "a"], dom: ["b", "a"] },
        },
        {
          description: "target is the portal itself",
          call: `propagationPaths({ body: { parent: null }, app: { parent: "body" }, tip: { parent: "app", portalTo: "body" } }, "tip")`,
          expected: { react: ["tip", "app", "body"], dom: ["tip", "body"] },
          hidden: true,
        },
      ],
      solution: `function propagationPaths(nodes, targetId) {
  const walk = (next) => {
    const path = [];
    for (let id = targetId; id; id = next(id)) path.push(id);
    return path;
  };
  return {
    react: walk((id) => nodes[id].parent),
    dom: walk((id) => nodes[id].portalTo ?? nodes[id].parent),
  };
}`,
      explanation: "React's event system collects listeners by walking `fiber.return`, which corresponds to `parent` here. The browser bubbles native events through `parentNode`, which a portal redirects to the container. Seeing both lists side by side explains why a React handler on `page` fires while a native listener on `page` would not.",
    },
  ],

  quiz: [
    {
      id: "q-portal-import",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which package exports `createPortal`?",
      options: ["react", "react-dom", "react-dom/server", "scheduler"],
      answer: 1,
      explanation: "Portals are a DOM renderer feature, so `createPortal` comes from `react-dom`.",
    },
    {
      id: "q-portal-bubble",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A React `onClick` on a component's wrapper `<div>` will fire when the user clicks a button inside a portal that component renders into `document.body`.",
      answer: true,
      explanation: "Synthetic events propagate through the React tree. The portal is a React descendant of the wrapper, so the click bubbles to it, regardless of DOM placement.",
    },
    {
      id: "q-portal-context",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A tooltip is portaled to `document.body`. Its parent is wrapped in `<ThemeContext value=\"dark\">`. What does `use(ThemeContext)` return inside the tooltip?",
      options: ["The default context value", "\"dark\"", "undefined", "It throws because the provider is not a DOM ancestor"],
      answer: 1,
      optionNotes: ["The provider is a fiber ancestor, so the default is not used.", null, "Context always resolves to a provider value or the default.", "Context lookup ignores the DOM."],
      explanation: "Context is resolved through the fiber tree. The portal's fiber is still below the provider.",
    },
    {
      id: "q-portal-ssr",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This component works in a Vite SPA but crashes in a server-rendered app. Why?",
      code: { language: "tsx", code: `export function Toast() {\n  return createPortal(<p>Saved</p>, document.body);\n}` },
      options: [
        "createPortal cannot render paragraphs",
        "`document` is not defined during server rendering",
        "Portals require a key",
        "Toast must be a class component",
      ],
      answer: 1,
      explanation: "The server has no DOM. Render the portal only after mount (a `mounted` flag set in `useEffect`) so server and first client render match.",
    },
    {
      id: "q-portal-a11y",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which are required for an accessible modal rendered through a portal? (Select all that apply)",
      options: [
        "Move focus into the dialog when it opens",
        "Restore focus to the trigger when it closes",
        "Make the background inert or otherwise unreachable",
        "Give the dialog a higher z-index than 9999",
      ],
      answers: [0, 1, 2],
      explanation: "Focus management and hiding the background are accessibility requirements. A z-index is a visual concern and is irrelevant for keyboard and screen-reader users.",
    },
  ],

  recap: [
    "`createPortal(children, domNode)` changes only where the DOM output is placed.",
    "Context, state, effects and error boundaries treat portal content as a normal React child.",
    "Synthetic events bubble through the React tree; native listeners follow the DOM tree.",
    "Accessible modals manage focus, Escape and an inert background; consider native `<dialog>`.",
    "Portals need a DOM, so render them on the client after mount.",
  ],

  flashcards: [
    { id: "fc-portal-def", kind: "definition", front: "What does `createPortal` do?", back: "Renders children into a different DOM node while keeping them at the same place in the React tree." },
    { id: "fc-portal-events", kind: "concept", front: "Which tree do React events bubble through from a portal?", back: "The **React (fiber) tree**, not the DOM tree." },
    { id: "fc-portal-ssr", kind: "mistake", front: "Why do portals break SSR if rendered immediately?", back: "`document` does not exist on the server; render after mount with a `mounted` flag." },
    { id: "fc-portal-syntax", kind: "syntax", front: "Signature of createPortal?", back: "`createPortal(children, domNode, key?)` from `react-dom`." },
  ],

  references: [
    { label: "react.dev: createPortal", url: "https://react.dev/reference/react-dom/createPortal" },
    { label: "MDN: <dialog> element", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog" },
    { label: "WAI-ARIA APG: Modal dialog pattern", url: "https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Compound components                                                */
/* -------------------------------------------------------------------------- */

const compoundComponents: Lesson = {
  slug: "compound-components",
  title: "Compound Components: Flexible APIs with Shared Implicit State",
  level: "advanced",
  minutes: 35,
  summary: "Design component families like <Tabs>, <Tabs.List> and <Tabs.Panel> that share state through context, support controlled and uncontrolled use, and let consumers arrange the markup.",
  objectives: [
    "Explain the compound component pattern and the problem it solves",
    "Share implicit state between a parent and its parts with context",
    "Support both controlled and uncontrolled usage of a compound component",
    "Compare compound components with configuration props and the slot pattern",
  ],
  keyConcepts: ["Compound component", "Implicit state", "Context provider", "Controlled vs uncontrolled", "Slots", "Inversion of control", "Static subcomponents"],

  what: `A **compound component** is a set of components that work together to form one widget, sharing state **implicitly** instead of through props the consumer has to wire up. The HTML \`<select>\` and \`<option>\` pair is the classic native example: options don't receive the selected value as a prop, yet they know whether they are selected.

\`\`\`tsx
<Tabs defaultValue="billing">
  <Tabs.List>
    <Tabs.Trigger value="profile">Profile</Tabs.Trigger>
    <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Panel value="profile">…</Tabs.Panel>
  <Tabs.Panel value="billing">…</Tabs.Panel>
</Tabs>
\`\`\`

The parent owns the state; the parts read it from **context**.`,

  why: `The alternative is a single component configured with props: \`<Tabs items={[{ label, content, icon, disabled, badge }]} />\`. Every new requirement (an icon here, a tooltip there, a different layout) adds another prop, and the component grows into an unmaintainable "prop soup".

Compound components practise **inversion of control**: the library owns behaviour (which tab is active, keyboard navigation, ARIA wiring) while the consumer owns **structure and content**. This is how design systems such as Radix UI, Reach UI, Headless UI and React Aria expose flexible, accessible primitives.`,

  how: `1. The root component (\`Tabs\`) holds the state (\`value\`) and creates a context value \`{ value, setValue }\`.
2. It renders a context provider around \`children\`.
3. Each part (\`Tabs.Trigger\`, \`Tabs.Panel\`) calls \`use(TabsContext)\` (or \`useContext\`) and derives what it needs: a trigger checks \`ctx.value === props.value\` and calls \`ctx.setValue\` on click; a panel renders only when its value is active.
4. Because context works at any depth, consumers can wrap parts in their own layout elements without breaking anything.

Parts are often attached as **static properties** (\`Tabs.Panel = TabsPanel\`) so they are discoverable and clearly belong together.`,

  subtopics: [
    {
      title: "Implicit state through context",
      body: `The context is a private implementation detail: it is not exported, so consumers cannot depend on its shape. A small hook (\`useTabsContext\`) reads it and throws a helpful error when a part is used outside its root.

> [!NOTE]
> Older compound components used \`React.Children.map\` plus \`cloneElement\` to inject props into direct children. That breaks as soon as a consumer wraps a part in a \`<div>\`, which is why context is the standard approach today.`,
      code: {
        language: "tsx",
        code: `const TabsContext = createContext<TabsCtx | null>(null);

function useTabsContext(component: string) {
  const ctx = use(TabsContext);
  if (!ctx) throw new Error(component + " must be rendered inside <Tabs>");
  return ctx;
}`,
      },
    },
    {
      title: "A Tabs example end to end",
      body: `Each trigger and panel needs matching ids for ARIA (\`aria-controls\` / \`aria-labelledby\`). \`useId()\` in the root generates a stable, SSR-safe prefix that parts combine with their \`value\`. Keyboard support (arrow keys move between triggers) also lives in the library, so every consumer gets it for free.`,
    },
    {
      title: "Controlled vs uncontrolled compound components",
      body: `Like \`<input>\`, a good compound component supports both modes:

- **Uncontrolled:** \`<Tabs defaultValue="a">\`. The component keeps its own state.
- **Controlled:** \`<Tabs value={tab} onValueChange={setTab}>\`. The parent owns the state, for example to sync it with the URL.

Implementation: if \`value\` is not \`undefined\`, use it and only call \`onValueChange\`; otherwise use internal state. Switching modes during a component's lifetime should be avoided (React warns about this for inputs, and libraries usually warn too).`,
      code: {
        language: "tsx",
        code: `function useControllableState<T>(value: T | undefined, defaultValue: T, onChange?: (v: T) => void) {
  const [internal, setInternal] = useState(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;
  const setValue = (next: T) => {
    if (!isControlled) setInternal(next);
    onChange?.(next);
  };
  return [current, setValue] as const;
}`,
      },
    },
    {
      title: "The slot pattern",
      body: `**Slots** are a lighter alternative: a component accepts named React nodes as props (\`header\`, \`footer\`, \`actions\`) and decides where to render them. Slots fix the layout but let the consumer supply content; compound components let the consumer control both content and arrangement.

Use slots for layout shells (\`<Card header={...} footer={...}>\`) and compound components for interactive widgets with shared state (tabs, accordions, menus, selects).`,
      code: {
        language: "tsx",
        code: `function Card({ header, footer, children }: {
  header?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section className="card">
      {header && <header>{header}</header>}
      <div className="card-body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </section>
  );
}`,
      },
    },
  ],

  syntax: {
    body: "Root component provides context; parts consume it; parts are attached as static properties.",
    code: {
      language: "tsx",
      code: `type AccordionCtx = { open: string | null; toggle: (id: string) => void };
const AccordionContext = createContext<AccordionCtx | null>(null);

function Accordion({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (id: string) => setOpen((cur) => (cur === id ? null : id));
  return <AccordionContext value={{ open, toggle }}>{children}</AccordionContext>;
}

function Item({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const ctx = use(AccordionContext)!;
  const isOpen = ctx.open === id;
  return (
    <div>
      <button aria-expanded={isOpen} onClick={() => ctx.toggle(id)}>{title}</button>
      {isOpen && <div>{children}</div>}
    </div>
  );
}

Accordion.Item = Item;`,
    },
  },

  examples: [
    {
      id: "compound-tabs",
      title: "Tabs with context",
      level: "basic",
      language: "tsx",
      code: `type TabsCtx = { value: string; setValue: (v: string) => void; baseId: string };
const TabsContext = createContext<TabsCtx | null>(null);

export function Tabs({ defaultValue, children }: { defaultValue: string; children: React.ReactNode }) {
  const [value, setValue] = useState(defaultValue);
  const baseId = useId();
  return <TabsContext value={{ value, setValue, baseId }}>{children}</TabsContext>;
}

function Trigger({ value, children }: { value: string; children: React.ReactNode }) {
  const ctx = use(TabsContext)!;
  const selected = ctx.value === value;
  return (
    <button role="tab" id={ctx.baseId + "-tab-" + value} aria-selected={selected}
            aria-controls={ctx.baseId + "-panel-" + value} onClick={() => ctx.setValue(value)}>
      {children}
    </button>
  );
}

function Panel({ value, children }: { value: string; children: React.ReactNode }) {
  const ctx = use(TabsContext)!;
  if (ctx.value !== value) return null;
  return <div role="tabpanel" id={ctx.baseId + "-panel-" + value}
              aria-labelledby={ctx.baseId + "-tab-" + value}>{children}</div>;
}

Tabs.List = (props: { children: React.ReactNode }) => <div role="tablist" {...props} />;
Tabs.Trigger = Trigger;
Tabs.Panel = Panel;`,
      explanation: "The consumer never passes `selected` or `onClick` to the triggers. The root owns the value; triggers and panels derive their state from context. Because context works at any depth, wrapping a trigger in a `<Tooltip>` or a layout `<div>` keeps working.",
    },
    {
      id: "compound-model",
      title: "Modelling implicit state with a provider stack",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of context: providers push values, consumers read the nearest one.
const stack = [];
const provide = (value, renderChildren) => {
  stack.push(value);
  try { return renderChildren(); } finally { stack.pop(); }
};
const read = () => stack[stack.length - 1];

// Parts read implicit state instead of receiving props.
const Trigger = (value) => (read().value === value ? "[" + value + "]" : " " + value + " ");
const Panel = (value) => (read().value === value ? "panel:" + value : "");

function Tabs(selected) {
  const ctx = { value: selected };
  return provide(ctx, () => {
    const list = ["profile", "billing", "team"].map(Trigger).join("|");
    const panels = ["profile", "billing", "team"].map(Panel).filter(Boolean);
    return list + "  " + panels.join("");
  });
}

console.log(Tabs("profile"));
console.log(Tabs("billing"));
console.log("stack empty after render:", stack.length === 0);`,
      expectedOutput: `[profile]| billing | team   panel:profile
 profile |[billing]| team   panel:billing
stack empty after render: true`,
      explanation: "React keeps a similar stack of context values while it renders: entering a provider pushes its value, leaving it pops it, and `useContext` reads the top value for that context. The parts never received the selected value as an argument; they read it from the nearest provider.",
    },
    {
      id: "compound-controlled",
      title: "Controlled usage synced with the URL",
      level: "advanced",
      language: "tsx",
      code: `function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") ?? "profile";

  return (
    <Tabs value={tab} onValueChange={(next) => setSearchParams({ tab: next })}>
      <Tabs.List>
        <Tabs.Trigger value="profile">Profile</Tabs.Trigger>
        <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Panel value="profile"><ProfileForm /></Tabs.Panel>
      <Tabs.Panel value="billing"><BillingForm /></Tabs.Panel>
    </Tabs>
  );
}`,
      explanation: "In controlled mode the `Tabs` root uses `value` from props and only reports changes via `onValueChange`. The URL becomes the source of truth, so the selected tab survives reloads and can be shared as a link. The same component also works uncontrolled with `defaultValue`.",
    },
    {
      id: "compound-select-real-world",
      title: "Real-world: a headless Select with Radix-style parts",
      level: "real-world",
      language: "tsx",
      code: `<Select.Root value={country} onValueChange={setCountry}>
  <Select.Trigger aria-label="Country">
    <Select.Value placeholder="Choose a country" />
  </Select.Trigger>
  <Select.Portal>
    <Select.Content>
      <Select.Group>
        <Select.Label>Europe</Select.Label>
        <Select.Item value="de">Germany</Select.Item>
        <Select.Item value="fr">France</Select.Item>
      </Select.Group>
    </Select.Content>
  </Select.Portal>
</Select.Root>`,
      explanation: "Radix UI's Select is a compound component: the root owns open state and value, `Item`s register themselves, `Value` displays the current label, and `Portal` (the previous lesson) moves the listbox to `<body>`. Keyboard navigation, typeahead and ARIA roles are implemented once in the library; the consumer controls markup and styling.",
    },
  ],

  visualization: {
    id: "react-context",
    caption: "Change the provider value and watch which consumers re-render. In a compound component the root is the provider and every part is a consumer, so switching tabs re-renders the triggers and panels but not unrelated siblings.",
  },

  internals: `### What happens when a compound root changes state

- The root calls \`setValue\`, which schedules a re-render of the **root**. It creates a **new context value object** and renders the provider.
- During reconciliation React compares the provider's new \`value\` with the previous one using \`Object.is\`. If it changed, React walks the subtree (\`propagateContextChange\`) and marks every fiber whose **dependencies list** includes this context, so those consumers re-render even if a \`memo\` parent in between bailed out.
- Each part calls \`use(Context)\`/\`useContext\`, which records the context in the fiber's dependencies and returns the current value from React's internal **context value stack**, pushed when entering a provider and popped when leaving it.

### Cost and tuning

Every part re-renders when the context value changes. For small widgets that is irrelevant. For large lists (a Select with 1,000 items), libraries split contexts (one for the value, one for stable callbacks), memoise the context value with \`useMemo\`, or use a subscription store so each item re-renders only when its own "selected" flag changes. With the React Compiler, the value object is memoised automatically.`,

  mistakes: [
    {
      title: "Using cloneElement to inject props into children",
      explanation: "`React.Children.map(children, c => cloneElement(c, { active }))` only reaches **direct** children. As soon as a consumer wraps a part in a `div`, fragment or another component, the injected props disappear. Use context.",
      wrong: { language: "tsx", code: `function Tabs({ value, children }) {\n  return Children.map(children, (child) =>\n    cloneElement(child, { selected: child.props.value === value }),\n  );\n}` },
      right: { language: "tsx", code: `function Tabs({ value, children }) {\n  return <TabsContext value={{ value }}>{children}</TabsContext>;\n}\n// parts call use(TabsContext) at any depth` },
    },
    {
      title: "Parts used outside their root fail silently",
      explanation: "If `Tabs.Panel` reads `null` from context and continues, it may crash with an unhelpful `Cannot read properties of null`. Provide a guard hook that throws a clear error message naming the missing parent.",
    },
    {
      title: "Ignoring the controlled prop when it is provided",
      explanation: "A component that always uses internal state, even when `value` is passed, ignores the parent's source of truth: the URL says `billing`, but the UI shows `profile`. Detect controlled mode with `value !== undefined` and never update internal state in that mode.",
      wrong: { language: "tsx", code: `const [value, setValue] = useState(props.defaultValue);\n// props.value is ignored entirely` },
      right: { language: "tsx", code: `const [value, setValue] = useControllableState(\n  props.value, props.defaultValue, props.onValueChange,\n);` },
    },
  ],

  bestPractices: [
    "Keep the context private and expose a guard hook that throws a descriptive error outside the root.",
    "Support both `defaultValue` (uncontrolled) and `value` + `onValueChange` (controlled), mirroring native inputs.",
    "Generate ARIA ids with `useId()` so server and client output match.",
    "Prefer slots for fixed layouts and compound components for interactive widgets with shared state.",
    "Split state and actions into separate contexts or memoise the value when parts are numerous.",
  ],

  interview: [
    {
      question: "What is the compound component pattern and why use it?",
      answer: "A family of components (e.g. `Tabs`, `Tabs.Trigger`, `Tabs.Panel`) that share implicit state, usually via a private context provided by the root. It inverts control: the library owns behaviour and accessibility, the consumer owns structure and content, avoiding ever-growing configuration props.",
      level: "intermediate",
    },
    {
      question: "Why is context preferred over React.Children and cloneElement for compound components?",
      answer: "`cloneElement` only reaches direct children and couples the parent to the child's props. Context works at any depth, so consumers can wrap parts in layout elements or their own components. React also discourages `Children` APIs because they are fragile.",
      level: "advanced",
    },
    {
      question: "How would you let a compound component be both controlled and uncontrolled?",
      answer: "Accept `value`, `defaultValue` and `onChange`. If `value !== undefined`, treat it as the source of truth and only call `onChange`; otherwise keep internal state initialised from `defaultValue` and also notify `onChange`. A `useControllableState` hook encapsulates this.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "controllable-tabs",
      title: "Controlled and uncontrolled tab state",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement the state logic of a compound \`Tabs\` component without React. Write \`createTabsState(options)\` where \`options\` may contain \`defaultValue\`, \`getValue\` (a function returning the controlled value, or \`undefined\` when uncontrolled) and \`onValueChange\`.

Return \`{ current(), select(value), isSelected(value) }\`:

- \`current()\` returns \`getValue()\` when it is not \`undefined\`, otherwise the internal value.
- \`select(v)\` updates the internal value **only when uncontrolled**, and always calls \`onValueChange(v)\` if provided.
- \`isSelected(v)\` compares \`v\` with \`current()\`.`,
      requirements: ["Controlled mode never mutates internal state", "Uncontrolled mode starts from `defaultValue`", "`onValueChange` is called on every select"],
      starter: `function createTabsState(options) {
  let internal = options.defaultValue;
  return {
    current() {
      return internal;
    },
    select(value) {
      internal = value;
    },
    isSelected(value) {
      return value === internal;
    },
  };
}
`,
      hints: [
        "Write a helper `isControlled()` that checks `options.getValue?.() !== undefined`.",
        "In `select`, only assign `internal` when not controlled, then call `options.onValueChange?.(value)`.",
        "`isSelected` should use `current()`, not `internal` directly.",
      ],
      tests: [
        {
          description: "uncontrolled: select changes current",
          call: `(() => { const t = createTabsState({ defaultValue: "a" }); t.select("b"); return t.current(); })()`,
          expected: "b",
        },
        {
          description: "controlled: select does not change current",
          call: `(() => { const t = createTabsState({ defaultValue: "a", getValue: () => "x" }); t.select("b"); return t.current(); })()`,
          expected: "x",
        },
        {
          description: "controlled: onValueChange receives the request",
          call: `(() => { const seen = []; const t = createTabsState({ getValue: () => "x", onValueChange: (v) => seen.push(v) }); t.select("b"); t.select("c"); return seen; })()`,
          expected: ["b", "c"],
        },
        {
          description: "isSelected follows the controlled value",
          call: `(() => { let url = "billing"; const t = createTabsState({ getValue: () => url, onValueChange: (v) => { url = v; } }); t.select("team"); return [t.isSelected("team"), t.isSelected("billing")]; })()`,
          expected: [true, false],
          hidden: true,
        },
      ],
      solution: `function createTabsState(options) {
  let internal = options.defaultValue;
  const controlledValue = () => (options.getValue ? options.getValue() : undefined);
  const isControlled = () => controlledValue() !== undefined;

  function current() {
    return isControlled() ? controlledValue() : internal;
  }

  return {
    current,
    select(value) {
      if (!isControlled()) internal = value;
      options.onValueChange?.(value);
    },
    isSelected(value) {
      return value === current();
    },
  };
}`,
      explanation: "This mirrors `useControllableState`. In controlled mode the owner (here, the `url` variable; in React, a parent's state or the router) is the single source of truth, and the component only *requests* changes through `onValueChange`. When the owner accepts the change, the next `current()` reflects it.",
    },
    {
      kind: "self-check",
      id: "design-accordion-api",
      title: "Design an Accordion compound API",
      difficulty: "medium",
      language: "tsx",
      prompt: "Design and implement `Accordion`, `Accordion.Item`, `Accordion.Trigger` and `Accordion.Content`. Items can be open one at a time (`type=\"single\"`) or many at a time (`type=\"multiple\"`). Support `defaultValue` and a controlled `value` + `onValueChange`. Each `Trigger` must have `aria-expanded` and `aria-controls` pointing to its `Content`.",
      requirements: ["Root holds state and provides context", "Item provides its own value to its Trigger and Content (nested context)", "Correct ARIA attributes using useId"],
      hints: [
        "You need two contexts: one for the accordion root, one for the current item.",
        "Store open values as an array; for `single`, replace the array with `[value]` or `[]`.",
      ],
      checklist: [
        "Wrapping a Trigger in an extra `<h3>` still works (context, not cloneElement)",
        "`type=\"single\"` closes the previously open item; `type=\"multiple\"` does not",
        "Passing `value` makes the component controlled; internal state is ignored",
        "Using `Accordion.Trigger` outside an `Accordion.Item` throws a descriptive error",
        "`aria-expanded` reflects the open state and `aria-controls` matches the content id",
      ],
      solution: `type RootCtx = { open: string[]; toggle: (v: string) => void };
const RootContext = createContext<RootCtx | null>(null);
const ItemContext = createContext<{ value: string; id: string } | null>(null);

function useRequired<T>(ctx: React.Context<T | null>, name: string) {
  const v = use(ctx);
  if (!v) throw new Error(name + " is used outside its parent");
  return v;
}

export function Accordion({ type = "single", value, defaultValue = [], onValueChange, children }: {
  type?: "single" | "multiple"; value?: string[]; defaultValue?: string[];
  onValueChange?: (v: string[]) => void; children: React.ReactNode;
}) {
  const [internal, setInternal] = useState(defaultValue);
  const open = value ?? internal;
  const toggle = (v: string) => {
    const isOpen = open.includes(v);
    const next = type === "single"
      ? (isOpen ? [] : [v])
      : (isOpen ? open.filter((x) => x !== v) : [...open, v]);
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };
  return <RootContext value={{ open, toggle }}>{children}</RootContext>;
}

function Item({ value, children }: { value: string; children: React.ReactNode }) {
  const id = useId();
  return <ItemContext value={{ value, id }}><div>{children}</div></ItemContext>;
}

function Trigger({ children }: { children: React.ReactNode }) {
  const root = useRequired(RootContext, "Accordion.Trigger");
  const item = useRequired(ItemContext, "Accordion.Trigger");
  const expanded = root.open.includes(item.value);
  return (
    <button aria-expanded={expanded} aria-controls={item.id + "-content"}
            id={item.id + "-trigger"} onClick={() => root.toggle(item.value)}>
      {children}
    </button>
  );
}

function Content({ children }: { children: React.ReactNode }) {
  const root = useRequired(RootContext, "Accordion.Content");
  const item = useRequired(ItemContext, "Accordion.Content");
  if (!root.open.includes(item.value)) return null;
  return <div role="region" id={item.id + "-content"} aria-labelledby={item.id + "-trigger"}>{children}</div>;
}

Accordion.Item = Item;
Accordion.Trigger = Trigger;
Accordion.Content = Content;`,
      explanation: "Two levels of context let deeply nested parts know both the root state and which item they belong to. Controlled mode is detected with `value !== undefined`. `useId` gives each item a unique, hydration-safe id for the ARIA relationships.",
    },
  ],

  quiz: [
    {
      id: "q-compound-mechanism",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How do parts of a modern compound component usually receive shared state?",
      options: ["Props passed by the consumer", "A private context provided by the root", "Global variables", "`React.Children.map` + `cloneElement`"],
      answer: 1,
      optionNotes: ["That would defeat the purpose: state is implicit.", null, "Globals break when two instances exist.", "This legacy approach only reaches direct children."],
      explanation: "The root provides a context value and each part consumes it, so state sharing works at any depth.",
    },
    {
      id: "q-compound-wrap",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After a consumer wrapped `<Tabs.Trigger>` in a `<Tooltip>`, the trigger no longer shows as selected. The root uses `Children.map(children, c => cloneElement(c, { selected }))`. What is the fix?",
      options: ["Add a key to each trigger", "Share state through context instead of cloneElement", "Wrap Tabs in memo", "Use a class component"],
      answer: 1,
      explanation: "`cloneElement` only modifies direct children; the tooltip is now the direct child. Context reaches the trigger at any depth.",
    },
    {
      id: "q-compound-controlled",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In controlled mode (`value` provided), a compound component should update its internal state when a trigger is clicked.",
      answer: false,
      explanation: "In controlled mode the parent owns the value. The component should only call `onValueChange`; the new value arrives through props when the parent accepts it.",
    },
    {
      id: "q-compound-slots",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need a `Card` with optional header and footer areas in fixed positions and no shared interactive state. Which pattern fits best?",
      options: ["Compound components with context", "Slot props (`header`, `footer`)", "A higher-order component", "A portal"],
      answer: 1,
      explanation: "Slots are simpler when the layout is fixed and no state is shared. Compound components shine for interactive widgets.",
    },
    {
      id: "q-compound-rerender",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "React compares the old and new context provider value with which function? (Write it as `X.y`)",
      accepted: ["Object.is"],
      explanation: "If `Object.is(oldValue, newValue)` is false, React marks every consumer of that context for re-render. A new object literal each render always fails this check.",
    },
  ],

  recap: [
    "Compound components share implicit state from a root to its parts via a private context.",
    "They invert control: the library owns behaviour and accessibility, the consumer owns structure.",
    "Context works at any depth; `cloneElement` only reaches direct children.",
    "Support `defaultValue` (uncontrolled) and `value` + `onValueChange` (controlled).",
    "Slots suit fixed layouts; compound components suit interactive widgets.",
  ],

  flashcards: [
    { id: "fc-compound-def", kind: "definition", front: "What is a compound component?", back: "A group of components (root + parts) that cooperate and share implicit state, usually via context." },
    { id: "fc-compound-control", kind: "concept", front: "How do you detect controlled mode?", back: "`value !== undefined`. Then use props as the source of truth and only call `onValueChange`." },
    { id: "fc-compound-clone", kind: "mistake", front: "Why avoid `cloneElement` for compound components?", back: "It only reaches direct children; wrapping a part breaks it." },
    { id: "fc-compound-slot", kind: "concept", front: "Slots vs compound components?", back: "Slots: named node props in fixed positions. Compound: consumer arranges parts that share state." },
  ],

  references: [
    { label: "react.dev: Passing data deeply with context", url: "https://react.dev/learn/passing-data-deeply-with-context" },
    { label: "react.dev: Alternatives to cloneElement", url: "https://react.dev/reference/react/cloneElement#alternatives" },
    { label: "WAI-ARIA APG: Tabs pattern", url: "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: HOCs and render props                                              */
/* -------------------------------------------------------------------------- */

const hocsAndRenderProps: Lesson = {
  slug: "hocs-and-render-props",
  title: "Higher-Order Components and Render Props",
  level: "advanced",
  minutes: 40,
  summary: "Understand the two classic logic-reuse patterns, their trade-offs (wrapper hell, prop collisions, lost refs and statics), and why custom hooks replaced most uses while both still appear in real codebases.",
  objectives: [
    "Write a higher-order component and compose several of them",
    "Handle displayName, refs (React 19 `ref` as a prop) and static hoisting in HOCs",
    "Write render-prop and children-as-function components",
    "Decide when a custom hook, HOC or render prop is the right tool today",
  ],
  keyConcepts: ["Higher-order function", "Higher-order component", "Composition", "displayName", "Ref forwarding", "Static hoisting", "Render prop", "Children as a function", "Wrapper hell"],

  what: `Both patterns answer one question: **how do several components reuse the same stateful logic?**

- A **higher-order component (HOC)** is a function that takes a component and returns a new component with extra behaviour: \`const Enhanced = withAuth(Profile)\`. It is the component version of a higher-order function.
- A **render prop** is a prop whose value is a function the component calls to decide what to render: \`<Mouse render={(pos) => <Cursor {...pos} />} />\`. When that function is passed as \`children\`, it is called **children as a function**.

Since React 16.8, **custom hooks** solve the same problem more directly, but HOCs and render props remain in libraries, legacy code and a few cases hooks cannot express.`,

  why: `Before hooks, function components could not hold state, and class components could not share lifecycle logic except by inheritance (which React discourages). HOCs (popularised by Redux's \`connect\` and React Router's \`withRouter\`) and render props (popularised by React Motion, Formik and Downshift) were the only composition tools for cross-cutting concerns: authentication, data subscriptions, logging, feature flags, mouse position.

You still need to understand them to maintain existing apps, to read library APIs (\`React.memo\` is a HOC; many virtualised list and form libraries use render props), and to wrap components you do not own, such as adding analytics or error boundaries around third-party widgets.`,

  how: `### HOC

\`\`\`tsx
function withLogger<P>(Wrapped: React.ComponentType<P>) {
  function WithLogger(props: P) {
    useEffect(() => console.log("mounted", Wrapped.name), []);
    return <Wrapped {...props} />;
  }
  return WithLogger;
}
\`\`\`

The HOC returns a **new component type** that renders the original with props passed through and optionally added. HOCs compose like functions: \`withAuth(withLogger(Page))\`.

### Render prop

The component owns the logic and **calls a function prop with its state**; the caller decides the markup. Data flows down explicitly in the function arguments, so there are no hidden props.`,

  subtopics: [
    {
      title: "Writing and composing HOCs",
      body: `A HOC must pass through all props it does not consume (\`{...props}\`), must not mutate the wrapped component, and must be created **outside** render: calling \`withX(Comp)\` inside a component body creates a new component type every render, so React unmounts and remounts the subtree and its state is lost.

Several HOCs are composed with a \`compose\` helper (right to left, like function composition): \`compose(withAuth, withTheme, withLogger)(Page)\` equals \`withAuth(withTheme(withLogger(Page)))\`.`,
      code: {
        language: "tsx",
        code: `const compose = (...hocs: Array<(c: any) => any>) => (Base: any) =>
  hocs.reduceRight((acc, hoc) => hoc(acc), Base);

export default compose(withAuth, withTheme, withLogger)(DashboardPage);`,
      },
    },
    {
      title: "displayName, refs and statics",
      body: `Three details make HOCs well-behaved:

- **displayName:** set \`WithX.displayName = "withX(" + (Wrapped.displayName ?? Wrapped.name) + ")"\` so DevTools and error stacks show \`withAuth(Profile)\` instead of anonymous wrappers.
- **Refs:** in **React 19**, function components receive \`ref\` as a normal prop, so spreading \`{...props}\` forwards it automatically. Before React 19, \`ref\` was stripped from props and HOCs had to use \`forwardRef\` (now deprecated for new code).
- **Statics:** a static like \`Page.getLayout\` lives on the original component, not on the wrapper. Copy them explicitly or with the \`hoist-non-react-statics\` package.`,
      code: {
        language: "tsx",
        code: `function withTracking<P extends object>(Wrapped: React.ComponentType<P>) {
  function WithTracking(props: P) {           // props include ref in React 19
    return <Wrapped {...props} />;
  }
  WithTracking.displayName = "withTracking(" + (Wrapped.displayName ?? Wrapped.name) + ")";
  return WithTracking;
}`,
      },
    },
    {
      title: "Render props and children as a function",
      body: `A render-prop component exposes its internal state through function arguments. It avoids HOC problems: there are no prop-name collisions (the caller names the arguments), it is obvious where each value comes from, and it can be used inline in JSX.

Its drawbacks: deeply nested callbacks when several are combined ("callback pyramid"), and a new function on every render, which defeats \`memo\` on the render-prop component unless the function is memoised.`,
      code: {
        language: "tsx",
        code: `<Query url="/api/user">
  {({ data, loading }) => (loading ? <Spinner /> : <Profile user={data} />)}
</Query>`,
      },
    },
    {
      title: "Wrapper hell and why hooks replaced both",
      body: `Stacking HOCs and render props produces deep trees of wrappers in DevTools ("wrapper hell"), makes props' origin implicit (which HOC injected \`user\`?), risks **prop collisions** when two HOCs inject the same name, and complicates typing.

Custom hooks share **stateful logic without adding components**: \`const user = useAuth(); const pos = useMouse();\`. Values are explicit local variables, there is no nesting, and TypeScript infers everything. Today, reach for a hook first.`,
    },
    {
      title: "When HOCs and render props are still the right tool",
      body: `- **Wrapping components you don't control:** \`memo(Component)\`, \`withErrorBoundary(Widget)\`, \`observer(Component)\` in MobX.
- **Conditionally rendering the wrapped component** (an auth guard that renders a login screen instead) or adding a **boundary** (error boundaries and Suspense are components, not hooks).
- **Render props for inversion of rendering**, where the library must control *where* your markup goes: virtualised lists (\`rowRenderer\`), \`<Formik>\`, React Aria's render-prop \`className={({ isFocused }) => ...}\`.`,
    },
  ],

  syntax: {
    body: "Side-by-side: the same mouse-tracking logic as a HOC, a render prop and a custom hook.",
    code: {
      language: "tsx",
      code: `// 1. Higher-order component
function withMouse<P>(Wrapped: React.ComponentType<P & { mouse: Point }>) {
  return function WithMouse(props: P) {
    const mouse = useMouse();
    return <Wrapped {...props} mouse={mouse} />;
  };
}

// 2. Render prop (children as a function)
function Mouse({ children }: { children: (mouse: Point) => React.ReactNode }) {
  const mouse = useMouse();
  return <>{children(mouse)}</>;
}

// 3. Custom hook (preferred today)
function useMouse(): Point {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: MouseEvent) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  return pos;
}`,
    },
  },

  examples: [
    {
      id: "hoc-compose-runnable",
      title: "HOCs are function composition",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Model a "component" as a function from props to a string.
const Profile = (props) => "<Profile name=" + props.name + " theme=" + props.theme + ">";

// HOCs take a component and return a new one.
const withTheme = (Wrapped) => (props) => Wrapped({ ...props, theme: "dark" });
const withUppercaseName = (Wrapped) => (props) => Wrapped({ ...props, name: props.name.toUpperCase() });
const withBorder = (Wrapped) => (props) => "[" + Wrapped(props) + "]";

const compose = (...hocs) => (Base) => hocs.reduceRight((acc, hoc) => hoc(acc), Base);

const Enhanced = compose(withBorder, withTheme, withUppercaseName)(Profile);
console.log(Enhanced({ name: "ada" }));

// Order matters: the outermost HOC sees props first.
const Overridden = compose(withUppercaseName, withTheme)((p) => p.theme);
console.log(Overridden({ name: "x", theme: "light" }));`,
      expectedOutput: `[<Profile name=ADA theme=dark>]
dark`,
      explanation: "`compose(a, b, c)(Base)` builds `a(b(c(Base)))`. When rendered, `withBorder` runs first, then `withTheme` adds `theme`, then `withUppercaseName` transforms `name`, and finally `Profile` renders. The second call shows a **prop collision**: the caller passed `theme: \"light\"` but `withTheme` silently overwrote it. Hidden overrides like this are a classic HOC bug.",
    },
    {
      id: "render-prop-runnable",
      title: "Render props: the caller decides the output",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A "component" that owns logic (filtering + counting) but not presentation.
function FilteredList({ items, query, children }) {
  const matches = items.filter((item) => item.toLowerCase().includes(query.toLowerCase()));
  return children({ matches, count: matches.length });
}

const fruits = ["Apple", "Apricot", "Banana", "Cherry"];

console.log(FilteredList({
  items: fruits,
  query: "ap",
  children: ({ matches, count }) => count + " result(s): " + matches.join(", "),
}));

console.log(FilteredList({
  items: fruits,
  query: "zz",
  children: ({ count }) => (count === 0 ? "No matches" : "found"),
}));`,
      expectedOutput: `2 result(s): Apple, Apricot
No matches`,
      explanation: "`FilteredList` contains the reusable logic and passes its results to a function. Each caller renders something different from the same data and names the arguments itself, so there is no risk of prop collisions. In JSX this is `<FilteredList items={...} query={q}>{({ matches }) => <ul>...</ul>}</FilteredList>`.",
    },
    {
      id: "hoc-auth-guard",
      title: "A typed auth HOC that conditionally renders",
      level: "advanced",
      language: "tsx",
      code: `type WithUser = { user: User };

export function withAuth<P extends WithUser>(Wrapped: React.ComponentType<P>) {
  function WithAuth(props: Omit<P, keyof WithUser>) {
    const { user, status } = useSession();
    if (status === "loading") return <Spinner />;
    if (!user) return <Navigate to="/login" replace />;
    return <Wrapped {...(props as P)} user={user} />;
  }
  WithAuth.displayName = "withAuth(" + (Wrapped.displayName ?? Wrapped.name) + ")";
  return WithAuth;
}

// Created once, at module level, never inside render
export const ProtectedSettings = withAuth(SettingsPage);`,
      explanation: "The HOC removes `user` from the outer props type (`Omit`) because it injects it. It can render something else entirely (a spinner or a redirect), which a plain hook cannot do on its own without the component cooperating. The `displayName` makes DevTools show `withAuth(SettingsPage)`.",
    },
    {
      id: "hooks-refactor",
      title: "Real-world: replacing a HOC stack with hooks",
      level: "real-world",
      language: "tsx",
      code: `// Before: three wrappers, implicit props, hard to type
export default connect(mapState)(withRouter(withTranslation()(OrderPage)));

function OrderPage({ order, history, t }: Props) { /* where did each prop come from? */ }

// After: explicit, flat, inferred types
export default function OrderPage() {
  const order = useAppSelector(selectCurrentOrder);
  const navigate = useNavigate();
  const { t } = useTranslation();
  // ...
}`,
      explanation: "Redux's `connect`, React Router's `withRouter` and i18next's `withTranslation` all have hook equivalents. The refactor removes three wrapper layers from the tree, makes every value's source visible, and lets TypeScript infer types without complex HOC generics. `withRouter` was removed in React Router v6, which forces this migration.",
    },
  ],

  internals: `### Why HOCs created inside render destroy state

React decides whether to keep a component's state by comparing the element **type** at the same position. \`withAuth(Page)\` returns a **new function** each time it is called. If called during render, the type differs on every render, so reconciliation unmounts the old subtree (running cleanups, discarding state and DOM) and mounts a fresh one.

### Refs before and after React 19

Before React 19, \`ref\` and \`key\` were extracted from props by \`createElement\`, so a HOC spreading \`{...props}\` silently dropped the ref. \`forwardRef\` created a special element type whose render function received \`ref\` as a second argument. In React 19, function components receive \`ref\` as a regular prop; \`forwardRef\` still works but is no longer needed and will be deprecated. Class components still do **not** receive \`ref\` in props.

### Render prop costs

A render prop is just a function call during the parent component's render. The returned elements become children of the render-prop component's fiber. Because an inline arrow is a new function each render, \`memo\` on the render-prop component never bails out; with the React Compiler, the arrow is memoised when its captured values are unchanged.`,

  mistakes: [
    {
      title: "Creating a HOC inside a component",
      explanation: "Each render produces a new component type, so the wrapped subtree remounts and loses all state, focus and scroll position.",
      wrong: { language: "tsx", code: `function Page() {\n  const Tracked = withTracking(Chart); // new type every render\n  return <Tracked />;\n}` },
      right: { language: "tsx", code: `const TrackedChart = withTracking(Chart); // module level, created once\n\nfunction Page() {\n  return <TrackedChart />;\n}` },
    },
    {
      title: "Not passing through props (or a ref)",
      explanation: "A HOC that renders `<Wrapped user={user} />` without spreading the incoming props breaks every other prop. Before React 19, spreading also did not forward `ref`; you needed `forwardRef`.",
      wrong: { language: "tsx", code: `const withUser = (Wrapped) => (props) => <Wrapped user={useUser()} />;` },
      right: { language: "tsx", code: `const withUser = (Wrapped) => (props) => <Wrapped {...props} user={useUser()} />;` },
    },
    {
      title: "Prop collisions between HOCs",
      explanation: "Two HOCs injecting the same prop name (`data`, `loading`) silently overwrite each other or the caller's prop. Namespace injected props or, better, use hooks where each value is a named local variable.",
    },
  ],

  bestPractices: [
    "Prefer custom hooks for sharing stateful logic; use HOCs and render props for wrapping or rendering concerns hooks cannot express.",
    "Create HOCs at module level, never inside render.",
    "Spread incoming props, set a descriptive `displayName`, and hoist statics in every HOC.",
    "Keep injected prop names explicit and typed; use `Omit` so callers cannot pass injected props.",
    "For render props, keep the function signature small and document the argument object.",
  ],

  interview: [
    {
      question: "What is a higher-order component? Give a real example.",
      answer: "A function that takes a component and returns a new component with added behaviour, e.g. `React.memo(Component)`, Redux's `connect(mapState)(Component)` or a `withErrorBoundary(Widget)`. It is the component equivalent of a higher-order function.",
      level: "intermediate",
    },
    {
      question: "What problems do HOCs and render props have, and how do hooks solve them?",
      answer: "HOCs: wrapper hell, implicit prop origin, prop collisions, lost refs (pre-React 19) and statics, complex typing. Render props: nested callback pyramids and new functions per render. Hooks reuse stateful logic without adding components; values are explicit locals, composition is flat, and types are inferred.",
      level: "advanced",
    },
    {
      question: "Why must you not call a HOC inside a render function?",
      answer: "It returns a new component type each render. React sees a different type at that position, unmounts the old subtree and mounts a new one, losing state and DOM and running effects again.",
      level: "advanced",
    },
    {
      question: "How does ref forwarding through a HOC differ in React 19?",
      answer: "In React 19 function components receive `ref` as a regular prop, so a HOC spreading `{...props}` forwards it. Earlier versions stripped `ref` from props, requiring `forwardRef` in the HOC.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "compose-hocs",
      title: "Implement compose",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `compose(...fns)` that returns a function applying `fns` **right to left**: `compose(f, g, h)(x)` equals `f(g(h(x)))`. With no functions, `compose()(x)` returns `x`. This is exactly how HOC stacks are combined.",
      requirements: ["Right-to-left application", "Works with zero functions", "Does not mutate the input array"],
      input: "compose((x) => x + 1, (x) => x * 2)(5)",
      expectedOutput: "11",
      starter: `function compose(...fns) {
  return (x) => fns.reduce((acc, fn) => fn(acc), x);
}
`,
      hints: [
        "The starter applies functions left to right. What changes if the order is reversed?",
        "`reduceRight` iterates from the last element to the first.",
      ],
      tests: [
        { description: "right to left", call: "compose((x) => x + 1, (x) => x * 2)(5)", expected: 11 },
        { description: "identity with no functions", call: "compose()(42)", expected: 42 },
        { description: "string wrappers", call: `compose((s) => "[" + s + "]", (s) => s.toUpperCase())("hoc")`, expected: "[HOC]" },
        { description: "three functions", call: "compose((x) => x - 1, (x) => x * 10, (x) => x + 2)(1)", expected: 29, hidden: true },
      ],
      solution: `function compose(...fns) {
  return (x) => fns.reduceRight((acc, fn) => fn(acc), x);
}`,
      explanation: "`reduceRight` starts with the last function, so the innermost wrapper is applied first, matching mathematical composition. `compose(withAuth, withLogger)(Page)` therefore produces `withAuth(withLogger(Page))`, where `withAuth` is the outermost component.",
    },
    {
      kind: "code",
      id: "with-retry",
      title: "A higher-order function: withRetry",
      difficulty: "medium",
      language: "javascript",
      prompt: `HOCs are higher-order functions applied to components. Practise the same idea on async functions: write \`withRetry(fn, attempts)\` returning a new async function that calls \`fn\` with the same arguments and retries when it rejects, up to \`attempts\` total calls. Resolve with the first successful result; if every attempt fails, reject with the **last** error. Also give the wrapped function a \`displayName\` of \`"withRetry(" + fn.name + ")"\`.`,
      requirements: ["Pass arguments through unchanged", "At most `attempts` calls", "Reject with the last error", "Set `displayName`"],
      starter: `function withRetry(fn, attempts) {
  const wrapped = async (...args) => fn(...args);
  return wrapped;
}
`,
      hints: [
        "Use a `for` loop from 1 to `attempts` with `try { return await fn(...args) } catch (e) { lastError = e }`.",
        "After the loop, `throw lastError`.",
        "Assign `wrapped.displayName = \"withRetry(\" + fn.name + \")\"` before returning.",
      ],
      tests: [
        {
          description: "succeeds on the third try",
          call: `(async () => { let n = 0; const flaky = async (x) => { n++; if (n < 3) throw new Error("fail " + n); return x * 2; }; const r = await withRetry(flaky, 5)(21); return [r, n]; })()`,
          expected: [42, 3],
        },
        {
          description: "rejects with the last error after all attempts",
          call: `(async () => { let n = 0; const bad = async () => { n++; throw new Error("boom " + n); }; try { await withRetry(bad, 3)(); return "resolved"; } catch (e) { return [e.message, n]; } })()`,
          expected: ["boom 3", 3],
        },
        {
          description: "sets displayName",
          call: `withRetry(async function fetchUser() {}, 2).displayName`,
          expected: "withRetry(fetchUser)",
        },
        {
          description: "passes arguments through",
          call: `withRetry(async (a, b) => a + b, 1)(2, 3)`,
          expected: 5,
          hidden: true,
        },
      ],
      solution: `function withRetry(fn, attempts) {
  async function wrapped(...args) {
    let lastError;
    for (let i = 1; i <= attempts; i++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  }
  wrapped.displayName = "withRetry(" + fn.name + ")";
  return wrapped;
}`,
      explanation: "The wrapper adds behaviour without changing the wrapped function, passes all arguments through (like a HOC spreading props) and labels itself for debugging (like a HOC's `displayName`). `return await` inside `try` is essential: without `await`, a rejection would escape the `try` block and no retry would happen.",
    },
  ],

  quiz: [
    {
      id: "q-hoc-def",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these is a higher-order component?",
      options: ["`useMemo`", "`React.memo`", "`createContext`", "`createPortal`"],
      answer: 1,
      explanation: "`React.memo(Component)` takes a component and returns a new component that skips re-rendering when props are shallowly equal.",
    },
    {
      id: "q-hoc-render",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every time `Dashboard` re-renders, the chart's zoom level resets. Why?",
      code: { language: "tsx", code: `function Dashboard({ data }) {\n  const ZoomableChart = withZoom(Chart);\n  return <ZoomableChart data={data} />;\n}` },
      options: [
        "`withZoom` does not spread props",
        "A new component type is created each render, so React remounts it",
        "`data` changed identity",
        "Charts cannot be wrapped in HOCs",
      ],
      answer: 1,
      explanation: "Calling the HOC during render returns a brand-new function each time. React compares element types, sees a different type and remounts, discarding state. Move `withZoom(Chart)` to module scope.",
    },
    {
      id: "q-render-prop-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const Counter = ({ start, children }) => children(start + 1);\nconsole.log(Counter({ start: 1, children: (n) => "n=" + n * 10 }));` },
      options: ["n=10", "n=20", "n=11", "undefined"],
      answer: 1,
      explanation: "`Counter` calls its child function with `start + 1` = 2, and the child returns `\"n=\" + 20`.",
    },
    {
      id: "q-ref-react19",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In React 19, a function component HOC that spreads `{...props}` onto the wrapped component also forwards a `ref` passed by the caller.",
      answer: true,
      explanation: "React 19 passes `ref` to function components as a regular prop, so spreading props forwards it. Earlier versions required `forwardRef`.",
    },
    {
      id: "q-hooks-replace",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which needs are still best served by a HOC or a component wrapper rather than only a custom hook? (Select all that apply)",
      options: [
        "Adding an error boundary around a third-party widget",
        "Sharing a `useWindowSize` calculation",
        "Skipping re-renders of a component with `memo`",
        "Reading the current user in many components",
      ],
      answers: [0, 2],
      explanation: "Error boundaries are components (no hook equivalent), and `memo` wraps a component type. Window size and current user are stateful logic, which hooks share best.",
    },
  ],

  recap: [
    "HOCs are functions from component to component; they compose right to left.",
    "Create HOCs at module level, spread props, set `displayName`, hoist statics.",
    "React 19 passes `ref` as a prop to function components, so `forwardRef` is no longer needed in HOCs.",
    "Render props pass state to a caller-supplied function; children-as-a-function is the same idea.",
    "Hooks replaced most uses; HOCs and render props remain for wrapping, boundaries and rendering inversion.",
  ],

  flashcards: [
    { id: "fc-hoc-def", kind: "definition", front: "Higher-order component?", back: "A function that takes a component and returns a new, enhanced component." },
    { id: "fc-render-prop", kind: "definition", front: "Render prop?", back: "A function-valued prop the component calls with its state to decide what to render." },
    { id: "fc-hoc-render", kind: "mistake", front: "What happens if you call a HOC inside render?", back: "A new component type each render: React remounts the subtree and state is lost." },
    { id: "fc-wrapper-hell", kind: "interview", front: "What is wrapper hell?", back: "Deeply nested HOC/render-prop wrappers that obscure where props come from; hooks flatten it." },
    { id: "fc-display-name", kind: "syntax", front: "How do you name a HOC wrapper for DevTools?", back: "`Wrapper.displayName = \"withX(\" + (Wrapped.displayName ?? Wrapped.name) + \")\"`" },
  ],

  references: [
    { label: "react.dev: Reusing logic with custom hooks", url: "https://react.dev/learn/reusing-logic-with-custom-hooks" },
    { label: "react.dev: memo", url: "https://react.dev/reference/react/memo" },
    { label: "React 19 release notes: ref as a prop", url: "https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const advancedComponentPatterns: Module = {
  slug: "advanced-component-patterns",
  title: "Advanced Component Patterns",
  level: "advanced",
  introduction: `Hooks give you reusable *logic*; this module is about reusable *structure*. You will render UI outside its parent with portals, build flexible component families with the compound component pattern, and learn the two classic composition patterns, higher-order components and render props, so you can maintain existing codebases and recognise when they are still the right tool.`,
  objectives: [
    "Render modals and popovers with portals and handle their event and accessibility implications",
    "Design compound components that share implicit state through context",
    "Write and compose higher-order components and render-prop components correctly",
    "Choose between hooks, HOCs, render props, slots and compound components",
  ],
  lessons: [portals, compoundComponents, hocsAndRenderProps],
  quiz: [
    {
      id: "m14-portal-tree",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A portal changes which of the following?",
      options: ["The React tree position", "The DOM parent of the rendered nodes", "Which context values are visible", "Which error boundary catches errors"],
      answer: 1,
      explanation: "Only the DOM placement changes. React tree position, context and error boundaries are all determined by the fiber tree.",
    },
    {
      id: "m14-compound-vs-config",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A `<Menu items=[...]>` component already has 14 props (`itemIcon`, `itemBadge`, `dividerAfter`, ...). Which refactor best addresses this?",
      options: ["Add more props", "Convert to a compound component (`Menu`, `Menu.Item`, `Menu.Separator`)", "Wrap it in a HOC", "Render it in a portal"],
      answer: 1,
      explanation: "Compound components hand structure to the consumer, so new layouts don't require new props.",
    },
    {
      id: "m14-hoc-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const a = (C) => (p) => "a(" + C(p) + ")";\nconst b = (C) => (p) => "b(" + C(p) + ")";\nconst Base = () => "x";\nconsole.log(a(b(Base))());` },
      options: ["b(a(x))", "a(b(x))", "x", "ab(x)"],
      answer: 1,
      explanation: "`a` is the outer wrapper, so its output surrounds `b`'s output, which surrounds `Base`'s.",
    },
    {
      id: "m14-hooks-first",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "For sharing stateful logic between components in new code, custom hooks are generally preferred over HOCs and render props.",
      answer: true,
      explanation: "Hooks share logic without adding wrapper components, keep values explicit and type-infer well.",
    },
    {
      id: "m14-events",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A dropdown menu is portaled to `<body>`. A native `document.addEventListener('mousedown')` \"click outside\" handler checks `wrapperRef.current.contains(e.target)`. Clicking a menu item closes the menu before the item's onClick runs. Why?",
      options: [
        "Portals swallow mousedown events",
        "In the DOM, the menu is not inside the wrapper, so `contains` returns false",
        "React events always run after native events",
        "`contains` does not work on portals",
      ],
      answer: 1,
      explanation: "Native APIs see the DOM tree. Check both the wrapper and the portal's DOM node (`menuRef.current.contains(e.target)`).",
    },
  ],
  assignment: {
    title: "Build an accessible headless UI kit",
    brief: "Create three primitives for a design system: a `Dialog` rendered through a portal, a compound `Tabs` component, and a `withErrorBoundary` HOC. Use them together on a settings page where each tab can open a dialog.",
    requirements: [
      "`Dialog` renders into `#modal-root` via `createPortal`, moves focus in, traps Tab, closes on Escape and restores focus",
      "`Tabs` exposes `Tabs.List`, `Tabs.Trigger` and `Tabs.Panel`, shares state via a private context and supports controlled and uncontrolled modes",
      "`withErrorBoundary(Component, Fallback)` wraps any component, sets `displayName` and forwards all props including `ref`",
      "The settings page syncs the active tab with a `?tab=` query parameter (controlled mode)",
    ],
    acceptanceCriteria: [
      "Wrapping a `Tabs.Trigger` in an extra element still works",
      "Using a `Tabs.Panel` outside `Tabs` throws a descriptive error",
      "Keyboard-only users can open, use and close the dialog without reaching background content",
      "React DevTools shows `withErrorBoundary(SettingsPanel)` as the wrapper name",
    ],
    stretchGoals: [
      "Add arrow-key navigation between tab triggers following the WAI-ARIA tabs pattern",
      "Re-implement `Dialog` with native `<dialog>` and compare the amount of code",
    ],
  },
  summary: [
    "Portals move DOM output but keep React tree semantics: context, state and synthetic event bubbling.",
    "Compound components share implicit state through context and hand structure to the consumer.",
    "HOCs wrap components; render props pass state to a function; both compose but can create wrapper hell.",
    "Custom hooks are the default for logic reuse; wrappers remain for boundaries, memo and rendering inversion.",
  ],
};

export default advancedComponentPatterns;
