import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: The rendering lifecycle (curriculum item 21)                        */
/* -------------------------------------------------------------------------- */

const renderingLifecycle: Lesson = {
  slug: "rendering-lifecycle",
  title: "The Rendering Lifecycle: Trigger, Render and Commit",
  level: "intermediate",
  minutes: 30,
  summary: "Follow a React update from the setState call to pixels on screen: trigger, render, commit, then effects, and learn exactly what makes a component re-render.",
  objectives: [
    "Name the three steps of every React update: trigger, render and commit",
    "Explain mount, update and unmount in terms of the component tree",
    "Predict which components re-render after a state change, and why",
    "Order layout effects, paint and passive effects, including cleanups",
    "Map historical class lifecycle methods to the modern hooks model",
  ],
  keyConcepts: ["Trigger", "Render phase", "Commit phase", "Mount / update / unmount", "Re-render cascade", "useLayoutEffect vs useEffect", "Class lifecycle methods (legacy)"],

  what: `In React, **rendering** means *calling your component functions* to find out what the UI should look like. It does **not** mean touching the DOM. Every screen update goes through the same three steps:

1. **Trigger**: something asks for an update (the initial \`root.render()\`, or a state setter such as \`setCount\`).
2. **Render**: React calls the component that changed (and, by default, all of its descendants) to compute a new tree of React elements, then compares it with the previous one.
3. **Commit**: React applies the *minimal* set of DOM changes, runs layout effects, lets the browser paint, and then runs passive effects (\`useEffect\`).

Over its life a component instance is **mounted** (first appears), **updated** any number of times (re-rendered with new props or state) and finally **unmounted** (removed).`,

  why: `Most React performance bugs and many correctness bugs come from a fuzzy model of when components run:

- A component that does expensive work in its body re-does it on **every** render, including renders caused by an unrelated parent update.
- Code with side effects in the render body (network calls, mutations, subscriptions) runs too often, and in Strict Mode twice, because React may call render many times before committing.
- Reading a DOM measurement in \`useEffect\` instead of \`useLayoutEffect\` causes a visible flicker, because \`useEffect\` runs *after* paint.

Knowing precisely what runs, in which order and how often, lets you put work in the right place and reason about re-renders instead of guessing.`,

  how: `**Trigger.** A state setter enqueues an update on the component's fiber and asks React to schedule a render for the root. Updates are batched, so several setters in one event cause one render.

**Render phase (pure, interruptible).** React walks the tree from the root, skipping components with no pending work, and calls each component that needs to render. A component that renders returns new elements; React then renders its children too, **regardless of whether their props changed**, unless a child bails out (\`React.memo\` with equal props, or the same element object as last time). The output is compared with the previous tree (reconciliation) and changes are recorded as effects on fibers. No DOM is touched.

**Commit phase (synchronous, cannot be interrupted).**

1. *Mutation*: insert, update and remove DOM nodes; detach and attach refs.
2. *Layout*: run \`useLayoutEffect\` cleanups and setups (children before parents). The DOM is updated but not yet painted.
3. The browser **paints**.
4. *Passive*: run \`useEffect\` cleanups for changed effects, then their setups (children before parents).`,

  subtopics: [
    {
      title: "Trigger: the two reasons a component renders",
      body: `A component renders for exactly one of these reasons:

- **Initial render**: \`createRoot(container).render(<App />)\` mounts the whole tree.
- **Re-render**: its own state (or a context it reads) changed, **or its parent re-rendered**.

Props changing is *not* a separate trigger: props only change because a parent rendered and passed new ones. This is why a state update high in the tree re-renders the whole subtree below it. Calling a setter with a value that is \`Object.is\`-equal to the current state usually skips the render entirely.`,
      code: {
        language: "tsx",
        code: `function App() {
  const [count, setCount] = useState(0);
  // Clicking re-renders App, and therefore Header and Footer,
  // even though neither receives "count".
  return (
    <>
      <Header />
      <button onClick={() => setCount(count + 1)}>{count}</button>
      <Footer />
    </>
  );
}`,
      },
    },
    {
      title: "Render phase: pure calculation only",
      body: `During render React calls your component like a function: \`const elements = MyComponent(props)\`. It must be **pure**: same props, state and context in, same JSX out, and no side effects. React relies on this to:

- call a component more than once before committing (Strict Mode does it on purpose in development);
- throw away a half-finished render when a more urgent update arrives (concurrent rendering);
- skip a component entirely when it can prove its output would not change.

Side effects belong in **event handlers** (things the user did) or **effects** (synchronising with something outside React after commit).`,
    },
    {
      title: "Commit phase and effect timing",
      body: `After a render React commits the changes. The order inside a commit is fixed:

| Step | What runs | DOM state |
|---|---|---|
| Mutation | DOM inserts/updates/removals, ref detach/attach | being changed |
| Layout | \`useLayoutEffect\` cleanup → setup, class \`componentDidMount/Update\` | updated, **not painted** |
| Paint | browser draws the frame | visible |
| Passive | \`useEffect\` cleanup → setup | visible |

Within each effect phase React visits **children before parents**, so a parent's effect can rely on its children's effects having run. On an update React first runs the cleanups of every effect whose dependencies changed, then the new setups.

> [!NOTE]
> If a layout effect sets state, React re-renders synchronously *before* the browser paints. That is how tooltips measure themselves without flicker, and also why heavy layout effects hurt responsiveness.`,
    },
    {
      title: "Mount, update, unmount",
      body: `- **Mount**: the component's fiber is created, state is initialised (lazy initialisers run once), DOM nodes are created and inserted, refs attached, then effects run for the first time.
- **Update**: the component re-renders with the same identity (same type at the same position, same key). State is preserved; effects whose dependencies changed run cleanup then setup.
- **Unmount**: the component disappears from the output, or its type or key changes. React runs every effect cleanup, detaches refs and removes its DOM nodes. Its state is gone; mounting it again starts fresh.

Whether a change is an *update* or an *unmount + mount* is decided by reconciliation, covered in the next lesson.`,
    },
    {
      title: "Historical mapping: class lifecycle methods",
      body: `Before hooks (React 16.8, 2019) lifecycles were methods on class components. They still work in React 19, but new code uses function components. A rough mapping:

| Class method | Phase | Function-component equivalent |
|---|---|---|
| \`constructor\` | render | \`useState\` initialiser |
| \`render\` | render | the function body |
| \`shouldComponentUpdate\` / \`PureComponent\` | render | \`React.memo\` |
| \`componentDidMount\` | commit (layout) | \`useLayoutEffect(fn, [])\` (or usually \`useEffect\`) |
| \`componentDidUpdate\` | commit (layout) | effect with dependencies |
| \`componentWillUnmount\` | commit | effect cleanup |
| \`getSnapshotBeforeUpdate\` | before mutation | no hook equivalent |
| \`componentDidCatch\` / \`getDerivedStateFromError\` | error handling | no hook equivalent (error boundaries are still classes) |

The \`componentWillMount\`, \`componentWillReceiveProps\` and \`componentWillUpdate\` methods ran in the render phase and encouraged side effects there. They were renamed \`UNSAFE_*\` in React 16.3 because concurrent rendering may call render-phase code several times.`,
    },
  ],

  syntax: {
    body: "There is no API for 'lifecycle' itself; you observe it by where you place code. This component logs every stage.",
    code: {
      language: "tsx",
      code: `function Probe({ label }: { label: string }) {
  console.log("render", label);                    // render phase: may run many times

  useLayoutEffect(() => {
    console.log("layout effect", label);          // after DOM mutation, before paint
    return () => console.log("layout cleanup", label);
  });

  useEffect(() => {
    console.log("effect", label);                 // after paint
    return () => console.log("effect cleanup", label);
  }, [label]);

  return <span>{label}</span>;
}`,
    },
  },

  examples: [
    {
      id: "render-is-a-call",
      title: "Rendering is just calling a function",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A "component" is a function from props to a description of UI.
function Greeting(props) {
  console.log("render Greeting(" + props.name + ")");
  return { type: "h1", props: { children: "Hello, " + props.name } };
}

// React calls it on mount...
const first = Greeting({ name: "Ada" });
// ...and calls it again on every re-render.
const second = Greeting({ name: "Ada" });

console.log(first.props.children);
console.log("same output:", JSON.stringify(first) === JSON.stringify(second));
console.log("same object:", first === second);`,
      expectedOutput: `render Greeting(Ada)
render Greeting(Ada)
Hello, Ada
same output: true
same object: false`,
      explanation: "A render produces a fresh description object every time, even when it is structurally identical. React does not paint these objects; it compares them with the previous ones and only touches the DOM where they differ. Because the function may be called many times, it must not perform side effects.",
    },
    {
      id: "rerender-cascade",
      title: "A state change re-renders the whole subtree",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Minimal model of React's default behaviour: when a component
// re-renders, all of its descendants re-render too.
const tree = {
  name: "App",
  children: [
    { name: "Header", children: [] },
    {
      name: "Main",
      children: [
        { name: "List", children: [{ name: "Item", children: [] }] },
        { name: "Sidebar", memo: true, children: [] },
      ],
    },
  ],
};

function render(node, log) {
  log.push(node.name);
  for (const child of node.children) {
    // React.memo with equal props bails out of the subtree
    if (child.memo) continue;
    render(child, log);
  }
}

function find(node, name) {
  if (node.name === name) return node;
  for (const c of node.children) {
    const hit = find(c, name);
    if (hit) return hit;
  }
  return null;
}

const log = [];
render(find(tree, "Main"), log); // setState inside Main
console.log(log.join(" -> "));`,
      expectedOutput: `Main -> List -> Item`,
      explanation: "State changed in `Main`, so `Main` and its descendants render; `App` and `Header` above or beside it do not. `Sidebar` is wrapped in `React.memo` and receives the same props, so React skips it. Real React decides this per fiber using pending-update lanes and prop identity, but the shape of the cascade is exactly this.",
    },
    {
      id: "effect-order",
      title: "Commit order: layout effects, paint, passive effects",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simulates one commit of the tree App > [Header, Main > Item].
// Effects run children-first (post-order); renders run parent-first.
const tree = { name: "App", children: [
  { name: "Header", children: [] },
  { name: "Main", children: [{ name: "Item", children: [] }] },
] };

const out = [];
function renderPhase(node) {
  out.push("render " + node.name);
  node.children.forEach(renderPhase);
}
function effectsPhase(node, kind) {
  node.children.forEach((c) => effectsPhase(c, kind));
  out.push(kind + " " + node.name);
}

renderPhase(tree);
out.push("-- mutate DOM --");
effectsPhase(tree, "layout");
out.push("-- browser paints --");
effectsPhase(tree, "effect");
console.log(out.join("\\n"));`,
      expectedOutput: `render App
render Header
render Main
render Item
-- mutate DOM --
layout Header
layout Item
layout Main
layout App
-- browser paints --
effect Header
effect Item
effect Main
effect App`,
      explanation: "Rendering goes top-down because a parent must run to produce its children. Effects run bottom-up: by the time `App`'s effect runs, every DOM node and child effect below it is ready, which is why a parent can safely measure or focus a child's DOM node. Layout effects complete before the paint; `useEffect` waits until after it.",
    },
    {
      id: "measure-tooltip",
      title: "Real-world: measuring without flicker",
      level: "real-world",
      language: "tsx",
      code: `function Tooltip({ anchorRect, text }: { anchorRect: DOMRect; text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  // Runs after the DOM is updated but BEFORE the browser paints.
  // The state update re-renders synchronously, so the user never
  // sees the tooltip in the wrong place.
  useLayoutEffect(() => {
    setHeight(ref.current!.getBoundingClientRect().height);
  }, [text]);

  const fitsAbove = anchorRect.top - height > 0;
  const top = fitsAbove ? anchorRect.top - height : anchorRect.bottom;

  return <div ref={ref} className="tooltip" style={{ top }}>{text}</div>;
}`,
      explanation: "The first render positions the tooltip with `height = 0`. With `useEffect` the user would briefly see that wrong position, then a jump. `useLayoutEffect` runs in the layout step of the commit, so the corrective re-render happens before paint. Use it only for measurements like this: it blocks painting.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Trigger a state update at different levels of the tree. Watch which components highlight as rendered: the updated component and all of its descendants, while ancestors and siblings stay idle. Toggle memo on a child to see its subtree skipped.",
  },

  internals: `### What actually happens on \`setState\`

1. The setter creates an **update object** \`{ lane, action, next }\` and appends it to the hook's circular update queue on the fiber.
2. React marks the fiber and all of its ancestors with the update's **lane** (\`fiber.lanes\` and \`childLanes\`) so the render can find it quickly, then schedules a task for the root.
3. When the task runs, React walks from the root. For a fiber with no pending lanes and unchanged props it **bails out** and, if \`childLanes\` is empty too, skips the entire subtree.
4. A fiber that must render calls the component; \`useState\` processes the queued updates to compute the new state.
5. Reconciliation compares new elements with existing child fibers and flags **effects**: \`Placement\`, \`Update\`, \`ChildDeletion\`, \`Passive\`, \`Layout\`, \`Ref\`.
6. **Commit** walks the flagged fibers: mutation, then layout, then schedules passive effects to run after paint (or synchronously if another discrete update forces them to flush first).

### Eager bailout

If a setter's new value is \`Object.is\` equal to the current state and the fiber has no other pending work, React can skip scheduling altogether. In other cases it may still call the component once and then discard the result without rendering children. Never depend on a component *not* running.

> [!INFO]
> The render phase can run, be paused, be thrown away and restart. Only the commit phase is guaranteed to happen once per visible update. That is why side effects belong after commit.`,

  mistakes: [
    {
      title: "Side effects in the render body",
      explanation: "Code in the component body runs on every render, possibly several times per committed update (Strict Mode, interrupted concurrent renders). Analytics calls, subscriptions and mutations there fire far too often.",
      wrong: { language: "tsx", code: `function Page({ id }: { id: string }) {\n  analytics.track("view", id); // runs on every render\n  return <Article id={id} />;\n}` },
      right: { language: "tsx", code: `function Page({ id }: { id: string }) {\n  useEffect(() => {\n    analytics.track("view", id); // once per committed change of id\n  }, [id]);\n  return <Article id={id} />;\n}` },
    },
    {
      title: "Assuming a child only re-renders when its props change",
      explanation: "By default a parent render re-renders every child, whatever its props. Wrap a child in `React.memo` (or let the React Compiler memoise) if skipping it is worthwhile, or move state down so fewer components sit below it.",
    },
    {
      title: "Reading layout in useEffect and getting a flicker",
      explanation: "`useEffect` runs after the browser paints. Measuring there and then setting state shows one wrong frame. Use `useLayoutEffect` for measure-then-adjust logic, and keep it fast.",
      wrong: { language: "tsx", code: `useEffect(() => {\n  setWidth(ref.current!.offsetWidth); // user sees the old width first\n}, []);` },
      right: { language: "tsx", code: `useLayoutEffect(() => {\n  setWidth(ref.current!.offsetWidth); // corrected before paint\n}, []);` },
    },
    {
      title: "Expecting effect order parent-first",
      explanation: "Effects run children before parents. A parent effect that assumes it runs first (for example registering a context consumer list before children register) will see children already registered. Design registrations so order does not matter.",
    },
  ],

  bestPractices: [
    "Keep render bodies pure: compute from props, state and context only; put side effects in event handlers or effects.",
    "Place state as low as possible in the tree so that updates re-render the smallest subtree.",
    "Prefer `useEffect`; reach for `useLayoutEffect` only when you must read layout and update before paint.",
    "Use the React DevTools Profiler (\"Highlight updates when components render\") to see real re-render cascades before optimising.",
    "Do not rely on a component *not* rendering for correctness; memoisation is a performance hint, not a guarantee.",
  ],

  interview: [
    {
      question: "What is the difference between rendering and committing in React?",
      answer: "Rendering is React calling components to compute the next element tree and diffing it against the current one; it is pure, may be paused, repeated or discarded, and does not touch the DOM. Committing applies the computed DOM mutations, attaches refs and runs layout effects synchronously, then passive effects after paint. A render without a commit has no visible result.",
      level: "beginner",
    },
    {
      question: "When does a React component re-render?",
      answer: "When its own state changes, when a context it consumes changes, or when its parent re-renders. Props changing is a consequence of the parent rendering, not an independent trigger. A child wrapped in `React.memo` skips the parent-caused re-render if all props are shallowly equal, but still re-renders for its own state or context changes.",
      level: "beginner",
    },
    {
      question: "In what order do useEffect callbacks run in a parent and its children, and why?",
      answer: "Children first, then parents, in both the layout and passive phases. React completes effects in a post-order traversal of the tree, so when a parent's effect runs all of its descendants' DOM nodes and effects are already in place, which lets the parent measure or coordinate them.",
      level: "intermediate",
    },
    {
      question: "Why were componentWillMount and componentWillReceiveProps deprecated?",
      answer: "They run during the render phase. With asynchronous (concurrent) rendering a render may be started, interrupted and restarted, so these methods could run several times per commit; side effects in them (fetching, subscribing) leaked or duplicated. React 16.3 renamed them `UNSAFE_` and added `getDerivedStateFromProps` (pure, static) and `getSnapshotBeforeUpdate` (commit phase) as safer alternatives.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lifecycle-log",
      title: "Log a mount: renders then effects",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `mountLog(tree)` for a tree of `{ name, children }` nodes. Return the log of an initial mount: first `\"render <name>\"` for every node in render order (parent before children, children left to right), then `\"effect <name>\"` for every node in effect order (children before parent).",
      requirements: ["Renders are listed before all effects", "Renders use pre-order traversal", "Effects use post-order traversal"],
      input: "mountLog({ name: \"A\", children: [{ name: \"B\", children: [] }] })",
      expectedOutput: "[\"render A\", \"render B\", \"effect B\", \"effect A\"]",
      starter: `function mountLog(tree) {
  const log = [];
  // 1. Walk the tree parent-first and record renders.
  // 2. Walk it children-first and record effects.
  return log;
}
`,
      hints: [
        "Two separate recursive walks are easiest: one for renders, one for effects.",
        "For renders push before recursing into children; for effects push after the children have been visited.",
      ],
      tests: [
        { description: "two levels", call: "mountLog({ name: 'A', children: [{ name: 'B', children: [] }] })", expected: ["render A", "render B", "effect B", "effect A"] },
        { description: "single node", call: "mountLog({ name: 'Root', children: [] })", expected: ["render Root", "effect Root"] },
        {
          description: "siblings and depth",
          call: "mountLog({ name: 'App', children: [{ name: 'Header', children: [] }, { name: 'Main', children: [{ name: 'Item', children: [] }] }] })",
          expected: ["render App", "render Header", "render Main", "render Item", "effect Header", "effect Item", "effect Main", "effect App"],
        },
      ],
      solution: `function mountLog(tree) {
  const log = [];
  function renderWalk(node) {
    log.push("render " + node.name);
    node.children.forEach(renderWalk);
  }
  function effectWalk(node) {
    node.children.forEach(effectWalk);
    log.push("effect " + node.name);
  }
  renderWalk(tree);
  effectWalk(tree);
  return log;
}`,
      explanation: "A parent has to render before React even knows its children exist, so the render phase is a pre-order walk. Effects are fired during completion, which happens after all children complete, so they appear in post-order. Because commit only begins after the whole render phase, every render log precedes every effect log.",
    },
    {
      kind: "code",
      id: "who-rerenders",
      title: "Predict the re-render set",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `whoRerenders(tree, updated)` where `tree` is `{ name, memo?, children }` and `updated` is the name of the component whose state changed. Return the names of components that render, in render order. The updated component always renders. Each descendant renders because its parent rendered, **unless** it has `memo: true` (assume its props are unchanged), in which case it and its whole subtree are skipped. Return `[]` if `updated` is not found.",
      requirements: ["Start from the updated component, not the root", "Skip memo children and their subtrees", "Ancestors and siblings never render"],
      input: "whoRerenders(tree, \"Main\")",
      expectedOutput: "[\"Main\", \"List\", \"Item\"]",
      starter: `function whoRerenders(tree, updated) {
  // Find the updated node, then walk its subtree.
  return [];
}
`,
      hints: [
        "Write a `find(node, name)` helper that searches the tree recursively.",
        "From the found node, recurse into children but `continue` past any child with `memo: true`.",
        "The updated node itself renders even if it is memoised: memo only blocks parent-caused renders.",
      ],
      tests: [
        {
          description: "update in the middle",
          call: "whoRerenders({ name: 'App', children: [{ name: 'Header', children: [] }, { name: 'Main', children: [{ name: 'List', children: [{ name: 'Item', children: [] }] }, { name: 'Sidebar', memo: true, children: [] }] }] }, 'Main')",
          expected: ["Main", "List", "Item"],
        },
        {
          description: "update at the root",
          call: "whoRerenders({ name: 'App', children: [{ name: 'A', children: [] }, { name: 'B', memo: true, children: [{ name: 'C', children: [] }] }] }, 'App')",
          expected: ["App", "A"],
        },
        {
          description: "memoised component's own state still renders it",
          call: "whoRerenders({ name: 'App', children: [{ name: 'B', memo: true, children: [{ name: 'C', children: [] }] }] }, 'B')",
          expected: ["B", "C"],
        },
        { description: "unknown component", call: "whoRerenders({ name: 'App', children: [] }, 'Nope')", expected: [], hidden: true },
      ],
      solution: `function whoRerenders(tree, updated) {
  function find(node) {
    if (node.name === updated) return node;
    for (const child of node.children) {
      const hit = find(child);
      if (hit) return hit;
    }
    return null;
  }
  const start = find(tree);
  if (!start) return [];
  const out = [];
  function render(node) {
    out.push(node.name);
    for (const child of node.children) {
      if (child.memo) continue; // equal props: bail out of the subtree
      render(child);
    }
  }
  render(start);
  return out;
}`,
      explanation: "State updates start rendering at the component that owns the state; nothing above it runs. Below it, React's default is to render every child. A memoised child with shallow-equal props bails out, and because its children only render when *it* renders (or have their own updates), the whole subtree is skipped.",
    },
    {
      kind: "self-check",
      id: "class-to-hooks",
      title: "Migrate a class lifecycle to hooks",
      difficulty: "medium",
      language: "tsx",
      prompt: `Rewrite this class component as a function component with hooks, keeping identical behaviour.

\`\`\`tsx
class ChatRoom extends React.Component<{ roomId: string }> {
  componentDidMount() { this.conn = connect(this.props.roomId); }
  componentDidUpdate(prev) {
    if (prev.roomId !== this.props.roomId) {
      this.conn.disconnect();
      this.conn = connect(this.props.roomId);
    }
  }
  componentWillUnmount() { this.conn.disconnect(); }
  render() { return <h1>Room {this.props.roomId}</h1>; }
}
\`\`\``,
      requirements: ["Use a single effect", "Connect on mount and on roomId change", "Disconnect on change and on unmount"],
      hints: ["The three lifecycle methods collapse into one effect with a cleanup.", "Put `roomId` in the dependency array; the cleanup handles both the change and the unmount case."],
      checklist: [
        "Uses `useEffect` with `[roomId]` as dependencies",
        "Creates the connection inside the effect, not in the render body",
        "Returns a cleanup that calls `disconnect()`",
        "No instance field or ref is needed to hold the connection",
      ],
      solution: `function ChatRoom({ roomId }: { roomId: string }) {
  useEffect(() => {
    const conn = connect(roomId);
    return () => conn.disconnect();
  }, [roomId]);
  return <h1>Room {roomId}</h1>;
}`,
      explanation: "Effects describe *synchronisation* rather than lifecycle moments. One effect keyed on `roomId` covers mount (first setup), update (cleanup of the old room, setup of the new) and unmount (final cleanup). This also removes the classic class bug of forgetting the `componentDidUpdate` branch.",
    },
  ],

  quiz: [
    {
      id: "q-render-dom",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In React, 'rendering' a component means updating its DOM nodes.",
      answer: false,
      explanation: "Rendering is calling the component to compute elements. DOM changes happen later, in the commit phase, and only where the new output differs from the old.",
    },
    {
      id: "q-rerender-trigger",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these cause a (non-memoised) component to re-render? (Select all that apply)",
      options: ["Its own state changes", "Its parent re-renders", "A context it reads changes", "A sibling's state changes", "A global variable it reads changes"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Siblings are independent; only the sibling's subtree renders.", "React does not track plain variables. Nothing re-renders until something calls a setter."],
      explanation: "Renders are triggered by state (including reducer state), context, and parent renders. React cannot observe mutations to ordinary variables.",
    },
    {
      id: "q-effect-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`Parent` renders `<Child />`. Both log in `useEffect(() => console.log(name), [])`. What is logged on mount?",
      options: ["Parent, Child", "Child, Parent", "Only Parent", "The order is random"],
      answer: 1,
      explanation: "Effects run in post-order: children complete before their parent, so the child's effect runs first.",
    },
    {
      id: "q-layout-vs-passive",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A popover measures its own height and repositions itself. Users see it jump for one frame. What is the most likely fix?",
      options: ["Wrap it in React.memo", "Move the measurement from useEffect to useLayoutEffect", "Add the height to the dependency array", "Use a class component"],
      answer: 1,
      explanation: "`useEffect` runs after paint, so one frame shows the unmeasured position. `useLayoutEffect` runs after DOM mutation but before paint, and a state update there re-renders synchronously before the user sees anything.",
    },
    {
      id: "q-unsafe",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Legacy render-phase lifecycles such as `componentWillMount` were renamed with which prefix in React 16.3?",
      accepted: ["UNSAFE_", "UNSAFE"],
      explanation: "`UNSAFE_componentWillMount`, `UNSAFE_componentWillReceiveProps` and `UNSAFE_componentWillUpdate` signal that they are unsafe under concurrent rendering, where render-phase code may run multiple times.",
    },
  ],

  recap: [
    "Every update is trigger → render (pure, may repeat) → commit (DOM, layout effects, paint, passive effects).",
    "Components re-render for their own state, consumed context, or because their parent rendered.",
    "Renders run parent-first; effects run children-first.",
    "`useLayoutEffect` runs before paint, `useEffect` after paint.",
    "Mount creates state and DOM; update preserves them; unmount runs cleanups and discards state.",
    "Class lifecycle methods map onto effects; render-phase `UNSAFE_` methods are legacy.",
  ],

  flashcards: [
    { id: "fc-three-steps", kind: "concept", front: "The three steps of a React update?", back: "**Trigger** (initial render or setState) → **Render** (call components, diff) → **Commit** (apply DOM changes, run effects)." },
    { id: "fc-rerender-why", kind: "interview", front: "Why does a child re-render when its props did not change?", back: "Because its parent rendered. React re-renders all descendants by default unless a child bails out (e.g. `React.memo` with equal props)." },
    { id: "fc-effect-order", kind: "concept", front: "Effect order between parent and child?", back: "Children first, then parent (post-order), for both layout and passive effects." },
    { id: "fc-layout", kind: "definition", front: "When does `useLayoutEffect` run?", back: "In the commit phase after DOM mutations and before the browser paints." },
    { id: "fc-side-effect", kind: "mistake", front: "Why not fetch data in the component body?", back: "The body runs on every render and may run multiple times per commit; side effects belong in effects or event handlers." },
  ],

  references: [
    { label: "react.dev: Render and Commit", url: "https://react.dev/learn/render-and-commit" },
    { label: "react.dev: Keeping Components Pure", url: "https://react.dev/learn/keeping-components-pure" },
    { label: "react.dev: useLayoutEffect", url: "https://react.dev/reference/react/useLayoutEffect" },
    { label: "react.dev: Component (class lifecycle reference)", url: "https://react.dev/reference/react/Component" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Virtual DOM and reconciliation (curriculum items 22, 23)            */
/* -------------------------------------------------------------------------- */

const virtualDomAndReconciliation: Lesson = {
  slug: "virtual-dom-and-reconciliation",
  title: "Virtual DOM and Reconciliation: How React Diffs Trees",
  level: "intermediate",
  minutes: 35,
  summary: "See React elements as a lightweight 'virtual DOM', learn the two heuristics that make diffing O(n), and use types and keys to control whether state is preserved or reset.",
  objectives: [
    "Describe React elements as plain objects and explain what the 'virtual DOM' really is",
    "State the two diffing heuristics and why they make reconciliation linear",
    "Predict when a component keeps its state and when it remounts",
    "Explain how keys identify children and how React detects moves",
    "Use the key prop deliberately to reset state",
  ],
  keyConcepts: ["React element", "Virtual DOM", "Reconciliation", "Type comparison", "Keys and identity", "Position in tree", "lastPlacedIndex", "Remount via key"],

  what: `A **React element** is a plain, immutable JavaScript object describing what should be on screen: \`{ type: "li", props: { className: "done", children: "Milk" }, key: null }\`. JSX compiles to calls that create these objects. A component's return value is a tree of them. This in-memory tree is what people call the **virtual DOM**.

**Reconciliation** is the algorithm React uses to compare the new element tree with the previous one and work out the minimal set of changes to apply to the real DOM (or to native views in React Native). It also decides, for every component instance, whether it is *the same instance* (state preserved) or a *new one* (state reset).`,

  why: `Directly rewriting the DOM on every change is slow and destroys browser state: focus, text selection, scroll position, half-typed input. Writing the minimal DOM operations by hand is error-prone.

React lets you describe the *whole* UI for the current state on every render and takes care of the minimal update. To do that quickly, it needs a fast way to compare trees, and you need to understand its rules:

- Swapping \`<input>\` for \`<textarea>\` wipes what the user typed, because a type change destroys the subtree.
- Using array indexes as keys in a reorderable list makes state (checkboxes, inputs) stick to the wrong rows.
- Giving a component a new \`key\` is the cleanest way to reset a form when the selected user changes.`,

  how: `A general tree diff that finds the minimum edits is roughly O(n³). React instead uses an O(n) heuristic based on two assumptions:

1. **Elements of different types produce different trees.** If the type at a position changes (\`div\` → \`section\`, \`UserCard\` → \`AdminCard\`), React does not compare their children: it unmounts the old subtree (state lost, DOM removed) and mounts the new one.
2. **Keys identify children across renders.** Among siblings, an element is matched to the previous one with the same \`key\` (or, without keys, the same index). Matched elements are *updated in place*; unmatched old ones are deleted; unmatched new ones are created.

For an element whose type and key match, React keeps the existing DOM node or component instance, updates changed attributes or props, and recurses into the children. Identity is therefore **(parent position, type, key)**, not the variable or JSX location in your source.`,

  subtopics: [
    {
      title: "What the virtual DOM is (and is not)",
      body: `"Virtual DOM" is a nickname for the element trees React components return. They are cheap to create (plain objects) and cheap to throw away. React keeps a longer-lived structure alongside them, the **fiber tree**, which holds state, effects and a pointer to the real DOM node (see the Fiber lesson in the next module).

The virtual DOM is not magic speed. Updating the DOM directly with exactly the right operations is always at least as fast. The value is the *programming model*: you describe UI declaratively and React computes the operations, with performance that is good enough by default and tunable when needed. Libraries such as Svelte and Solid achieve the same model without a virtual DOM by compiling fine-grained updates.`,
      code: {
        language: "tsx",
        code: `// JSX ...
const el = <li className="done">Milk</li>;

// ... compiles (automatic runtime) to roughly:
const el2 = jsx("li", { className: "done", children: "Milk" });

// ... which returns a plain object:
// { $$typeof: Symbol(react.transitional.element), type: "li",
//   key: null, props: { className: "done", children: "Milk" } }`,
      },
    },
    {
      title: "Heuristic 1: different type means a different tree",
      body: `When the element type at a position changes, React tears down the old subtree completely: effect cleanups run, DOM nodes are removed and **all state below is lost**, even if the new subtree contains the same child components.

This also applies to *components defined inside other components*: each render creates a new function, so the type is different every time and the child remounts on every render. Always define components at module level.`,
      code: {
        language: "tsx",
        code: `// isEditing toggles <div> ↔ <form>: Counter inside is remounted and reset.
return isEditing
  ? <form><Counter /></form>
  : <div><Counter /></div>;`,
      },
    },
    {
      title: "Heuristic 2: keys give siblings a stable identity",
      body: `Without keys, children are matched by **index**. Inserting an item at the start of a list makes every existing item match the *wrong* previous element, so React updates every row and any per-row state (an expanded panel, an \`<input>\` value) shifts to the neighbouring row.

With stable keys (database ids), React matches items by key, so inserting at the top creates one new row and leaves the others untouched. Keys only need to be unique **among siblings**. The basics of using keys in lists are in the *Conditional rendering and lists* module; here we look at what React does with them.`,
    },
    {
      title: "How React detects moves (lastPlacedIndex)",
      body: `React's list diff walks the new children left to right and keeps \`lastPlacedIndex\`: the largest old index among children kept so far. For each new child matched by key:

- if its old index is **≥ lastPlacedIndex**, it can stay where it is and \`lastPlacedIndex\` becomes its old index;
- if its old index is **smaller**, it must be **moved** (re-inserted after the previous sibling).

This is simple and linear, but it means moving the *last* item to the front (\`[a,b,c,d] → [d,a,b,c]\`) marks \`a\`, \`b\` and \`c\` as moved rather than just \`d\`. It is still correct, only a few more DOM moves than optimal.`,
    },
    {
      title: "Preserving and resetting state on purpose",
      body: `State lives in the fiber at a given position, not in the JSX. Consequences:

- The same component type at the same position keeps its state even if you render it from a different branch of a ternary.
- Rendering it at a different position (for example wrapped in an extra \`<div>\`) resets it.
- Changing its \`key\` resets it, even at the same position. \`<Profile key={userId} />\` is the idiomatic way to start fresh when the subject changes, instead of an effect that copies props into state.`,
      code: {
        language: "tsx",
        code: `// Both branches render <Counter /> at the same position: state is SHARED.
{isPlayerA ? <Counter person="Taylor" /> : <Counter person="Sarah" />}

// Different keys: each player gets its own, freshly reset counter.
{isPlayerA
  ? <Counter key="Taylor" person="Taylor" />
  : <Counter key="Sarah" person="Sarah" />}`,
      },
    },
  ],

  syntax: {
    body: "Keys are passed like props but are consumed by React and are not visible to the component.",
    code: {
      language: "tsx",
      code: `<ul>
  {todos.map((todo) => (
    <TodoRow key={todo.id} todo={todo} />   // stable, unique among siblings
  ))}
</ul>

<EditUserForm key={selectedUser.id} user={selectedUser} />  // reset on change

<>{/* Fragments in lists need the long form to take a key */}
  {rows.map((r) => <Fragment key={r.id}><dt>{r.term}</dt><dd>{r.def}</dd></Fragment>)}
</>`,
    },
  },

  examples: [
    {
      id: "elements-are-objects",
      title: "Elements are plain objects",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny createElement, shaped like React's
function h(type, props, ...children) {
  const { key = null, ...rest } = props || {};
  return { type, key, props: { ...rest, children } };
}

const list = h("ul", null,
  h("li", { key: "a" }, "Apples"),
  h("li", { key: "b" }, "Bread"),
);

console.log(list.type, list.props.children.length);
console.log(JSON.stringify(list.props.children[1]));
console.log(Object.isFrozen(list) ? "frozen" : "plain object");`,
      expectedOutput: `ul 2
{"type":"li","key":"b","props":{"children":["Bread"]}}
plain object`,
      explanation: "This is all a 'virtual DOM' node is: a type, a key and props (children are a prop). Real React also adds a `$$typeof` symbol (to prevent JSON-injected fake elements) and freezes elements in development to stop you mutating them.",
    },
    {
      id: "index-vs-key",
      title: "Index matching vs key matching",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each row has internal state (e.g. a checkbox). Which state does
// each new row inherit after inserting "zed" at the top?
const before = [
  { id: "ann", checked: true },
  { id: "bob", checked: false },
];
const after = ["zed", "ann", "bob"];

function byIndex() {
  return after.map((id, i) => id + ":" + (before[i] ? before[i].checked : "new"));
}
function byKey() {
  const old = new Map(before.map((row) => [row.id, row]));
  return after.map((id) => id + ":" + (old.has(id) ? old.get(id).checked : "new"));
}

console.log("index keys:", byIndex().join(" "));
console.log("stable keys:", byKey().join(" "));`,
      expectedOutput: `index keys: zed:true ann:false bob:new
stable keys: zed:new ann:true bob:false`,
      explanation: "Matching by index makes the new `zed` row inherit `ann`'s checked state and shifts every row's state down by one. Matching by stable key keeps each row's state with its data and creates only one new row. This is the bug you get with `key={index}` on a list that can be reordered or prepended.",
    },
    {
      id: "type-change-remount",
      title: "Type or key change means remount",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Model: React keeps an instance (with state) per (type, key) at a position.
let nextId = 1;
let current = null;

function reconcile(element) {
  if (current && current.type === element.type && current.key === element.key) {
    current.props = element.props;          // update in place
    return "update #" + current.id + " (state kept: " + current.state + ")";
  }
  if (current) console.log("  unmount #" + current.id);
  current = { ...element, id: nextId++, state: 0 };
  return "mount #" + current.id;
}

console.log(reconcile({ type: "Counter", key: null, props: { label: "A" } }));
current.state = 5; // user clicked five times
console.log(reconcile({ type: "Counter", key: null, props: { label: "B" } }));
console.log(reconcile({ type: "Counter", key: "user-2", props: { label: "B" } }));
console.log(reconcile({ type: "Timer", key: "user-2", props: {} }));`,
      expectedOutput: `mount #1
update #1 (state kept: 5)
  unmount #1
mount #2
  unmount #2
mount #3`,
      explanation: "Changing props never resets state: the instance is updated. Changing the key or the type does: React unmounts the old instance (running cleanups) and mounts a fresh one with initial state. This is exactly the lever behind `<Form key={userId} />`.",
    },
    {
      id: "reset-with-key",
      title: "Real-world: reset a form when the selection changes",
      level: "real-world",
      language: "tsx",
      code: `function Inbox({ contacts }: { contacts: Contact[] }) {
  const [selected, setSelected] = useState(contacts[0]);
  return (
    <div className="inbox">
      <ContactList contacts={contacts} onSelect={setSelected} />
      {/* Without key, a half-written draft would stay when switching
          contact, because Chat stays at the same position with the same type. */}
      <Chat key={selected.id} contact={selected} />
    </div>
  );
}

function Chat({ contact }: { contact: Contact }) {
  const [draft, setDraft] = useState("");  // fresh for each contact
  return <textarea value={draft} onChange={(e) => setDraft(e.target.value)}
                   placeholder={"Message " + contact.name} />;
}`,
      explanation: "Keying `Chat` by contact id makes React treat each contact's chat as a different component instance. Switching contacts unmounts the old one (discarding its draft) and mounts a new one. The alternative, an effect that calls `setDraft(\"\")` when `contact` changes, renders once with the stale draft first and is easy to get wrong.",
    },
  ],

  visualization: {
    id: "react-reconciliation",
    caption: "Edit the 'before' and 'after' lists and toggle between index keys and stable keys. Watch which rows are kept, moved, inserted or deleted, and notice how per-row state follows the key, not the position.",
  },

  internals: `### Child reconciliation in React's source

\`reconcileChildFibers\` handles three cases: a single element, text, or an array/iterable.

For arrays (\`reconcileChildrenArray\`) React runs in passes:

1. **Fast path**: walk old fibers and new elements in parallel while keys match, updating in place. Most updates (no insertions or reorders) finish here.
2. If the new list is exhausted, **delete** the remaining old fibers. If the old list is exhausted, **create** the remaining new ones.
3. Otherwise, put the remaining old fibers in a **Map keyed by key (or index)**, then for each remaining new element look up a match, reuse it if the type is the same, and decide *placement* with \`lastPlacedIndex\`. Old fibers left in the map are deleted.

### Effects, not immediate DOM operations

The diff does not touch the DOM. It sets flags on fibers (\`Placement\`, \`Update\`, \`ChildDeletion\`) and the commit phase performs them. For updates to host components, React computes changed attributes during completion and applies them during commit.

### Development-only checks

Missing keys in arrays trigger a console warning in development. Duplicate keys also warn; React then behaves unpredictably for those siblings (one may be dropped or duplicated), so treat the warning as a bug.

> [!NOTE]
> The O(n) claim depends on the heuristics. A pathological case such as wrapping the whole app in a different element type rebuilds everything, which is correct but expensive.`,

  mistakes: [
    {
      title: "Using the array index as key in a dynamic list",
      explanation: "Index keys are fine for static lists that never reorder, filter or prepend. Otherwise state and uncontrolled inputs attach to the wrong rows and React does extra work.",
      wrong: { language: "tsx", code: `{todos.map((todo, i) => <TodoRow key={i} todo={todo} />)}` },
      right: { language: "tsx", code: `{todos.map((todo) => <TodoRow key={todo.id} todo={todo} />)}` },
    },
    {
      title: "Generating keys during render",
      explanation: "`key={Math.random()}` or `key={crypto.randomUUID()}` in render gives every item a new identity on every render: React unmounts and remounts every row, losing focus and state and doing far more DOM work. Generate ids when the data is created.",
      wrong: { language: "tsx", code: `{items.map((item) => <Row key={crypto.randomUUID()} item={item} />)}` },
      right: { language: "tsx", code: `const addItem = (text: string) =>\n  setItems((xs) => [...xs, { id: crypto.randomUUID(), text }]);` },
    },
    {
      title: "Defining components inside components",
      explanation: "A component declared inside another component's body is a new function every render, so its type never matches the previous one. React remounts it each time: state resets and inputs lose focus on every keystroke.",
      wrong: { language: "tsx", code: `function Form() {\n  function Field() { return <input />; } // new type every render\n  return <Field />;\n}` },
      right: { language: "tsx", code: `function Field() { return <input />; }\nfunction Form() { return <Field />; }` },
    },
    {
      title: "Syncing props into state with an effect instead of a key",
      explanation: "Copying a prop into state and resetting it in an effect causes an extra render with stale values. If the whole component should start over when an id changes, give it `key={id}`.",
    },
  ],

  bestPractices: [
    "Use stable, unique ids from your data as keys; generate ids when creating items, never during render.",
    "Keep the element type at a position stable when you want to keep state; avoid toggling wrapper elements around stateful children.",
    "Use `key` intentionally to reset a subtree when its identity changes (selected user, route param).",
    "Declare components at module top level so their type identity is stable.",
    "Treat missing-key and duplicate-key warnings as bugs, not noise.",
  ],

  interview: [
    {
      question: "What is the virtual DOM, and is it faster than the real DOM?",
      answer: "It is the tree of plain element objects that components return. React compares the new tree with the previous one and applies only the differences to the real DOM. It is not inherently faster than optimal hand-written DOM updates; its benefit is a declarative model with good-enough default performance. Compilers like Svelte or Solid get the same model without one.",
      level: "beginner",
    },
    {
      question: "Explain React's diffing heuristics and why they make reconciliation O(n).",
      answer: "1) Elements of different types produce different trees, so React replaces the subtree instead of comparing children. 2) Siblings are matched by key (or index), so React does not search for the best match across the tree. Each node is visited a constant number of times, giving linear time instead of the O(n³) of a general minimum tree edit distance.",
      level: "intermediate",
    },
    {
      question: "Why are index keys problematic, and when are they acceptable?",
      answer: "With index keys, identity is tied to position. Inserting, removing or reordering items shifts identities, so component state and uncontrolled input values end up on the wrong items, and React performs updates on every shifted row. They are acceptable for static lists that are never reordered, filtered or prepended and whose items have no state.",
      level: "intermediate",
    },
    {
      question: "How does React decide which items in a keyed list moved?",
      answer: "It walks new children in order, tracking `lastPlacedIndex`, the highest old index among children kept in place. A matched child whose old index is lower than `lastPlacedIndex` is marked for placement (a move); otherwise it stays and updates `lastPlacedIndex`. Unmatched new children are inserted and unmatched old ones deleted. Moving the last item to the front therefore moves every other item.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "same-instance",
      title: "Will state survive?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `keepsState(prev, next)` that returns `true` when React would **update** the existing component instance (state preserved) and `false` when it would **remount**. Both arguments are elements `{ type, key }` rendered at the same position. A missing key is `null`.",
      requirements: ["Compare type", "Compare key", "Return a boolean"],
      input: "keepsState({ type: 'Form', key: null }, { type: 'Form', key: 'u2' })",
      expectedOutput: "false",
      starter: `function keepsState(prev, next) {
  return true;
}
`,
      hints: ["Identity at a position is the pair (type, key).", "Both must be strictly equal for an update."],
      tests: [
        { description: "same type, no keys", call: "keepsState({ type: 'Form', key: null }, { type: 'Form', key: null })", expected: true },
        { description: "key added", call: "keepsState({ type: 'Form', key: null }, { type: 'Form', key: 'u2' })", expected: false },
        { description: "type changed", call: "keepsState({ type: 'div', key: null }, { type: 'section', key: null })", expected: false },
        { description: "same type and key", call: "keepsState({ type: 'Row', key: 'a' }, { type: 'Row', key: 'a' })", expected: true, hidden: true },
      ],
      solution: `function keepsState(prev, next) {
  return prev.type === next.type && prev.key === next.key;
}`,
      explanation: "React reuses a fiber only when both type and key match. Any other change unmounts the old subtree, discarding its state, and mounts a new one.",
    },
    {
      kind: "code",
      id: "mini-reconciler",
      title: "Mini reconciler: keyed list diff",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`diffChildren(oldChildren, newChildren)\` using React's placement algorithm. Each child is \`{ key, type }\`; keys are unique among siblings. Return a list of operations as strings:

1. Walk \`newChildren\` left to right with \`lastPlacedIndex = 0\`:
   - no old child with this key → \`"insert:<key>"\`
   - old child with this key but a different type → \`"replace:<key>"\` (do not change \`lastPlacedIndex\`)
   - same key and type, old index < \`lastPlacedIndex\` → \`"move:<key>"\`
   - otherwise → \`"keep:<key>"\` and set \`lastPlacedIndex\` to that old index
2. Then, for each old child (in old order) whose key does not appear in \`newChildren\`, append \`"remove:<key>"\`.`,
      requirements: ["Match children by key with a Map", "Use lastPlacedIndex to decide moves", "Emit removals last, in old order"],
      input: "diffChildren([{key:'a',type:'li'},{key:'b',type:'li'},{key:'c',type:'li'}], [{key:'b',type:'li'},{key:'c',type:'li'},{key:'a',type:'li'}])",
      expectedOutput: "[\"keep:b\", \"keep:c\", \"move:a\"]",
      starter: `function diffChildren(oldChildren, newChildren) {
  const ops = [];
  // Build a Map from key to { index, type } for the old children.
  // Walk the new children, tracking lastPlacedIndex.
  // Finally emit removals.
  return ops;
}
`,
      hints: [
        "Create `const oldByKey = new Map(oldChildren.map((c, i) => [c.key, { index: i, type: c.type }]))`.",
        "For a match with the same type: `if (old.index < lastPlacedIndex) move else { keep; lastPlacedIndex = old.index }`.",
        "Collect the new keys in a Set to find which old children to remove.",
      ],
      tests: [
        {
          description: "rotate first item to the end",
          call: "diffChildren([{key:'a',type:'li'},{key:'b',type:'li'},{key:'c',type:'li'}], [{key:'b',type:'li'},{key:'c',type:'li'},{key:'a',type:'li'}])",
          expected: ["keep:b", "keep:c", "move:a"],
        },
        {
          description: "move last item to the front moves the others",
          call: "diffChildren([{key:'a',type:'li'},{key:'b',type:'li'},{key:'c',type:'li'},{key:'d',type:'li'}], [{key:'d',type:'li'},{key:'a',type:'li'},{key:'b',type:'li'},{key:'c',type:'li'}])",
          expected: ["keep:d", "move:a", "move:b", "move:c"],
        },
        {
          description: "insert, remove and replace",
          call: "diffChildren([{key:'a',type:'li'},{key:'b',type:'li'},{key:'c',type:'li'}], [{key:'x',type:'li'},{key:'a',type:'li'},{key:'c',type:'p'}])",
          expected: ["insert:x", "keep:a", "replace:c", "remove:b"],
        },
        { description: "unchanged list", call: "diffChildren([{key:'a',type:'li'},{key:'b',type:'li'}], [{key:'a',type:'li'},{key:'b',type:'li'}])", expected: ["keep:a", "keep:b"] },
        { description: "everything removed", call: "diffChildren([{key:'a',type:'li'},{key:'b',type:'li'}], [])", expected: ["remove:a", "remove:b"], hidden: true },
      ],
      solution: `function diffChildren(oldChildren, newChildren) {
  const ops = [];
  const oldByKey = new Map(oldChildren.map((c, i) => [c.key, { index: i, type: c.type }]));
  const newKeys = new Set(newChildren.map((c) => c.key));
  let lastPlacedIndex = 0;

  for (const child of newChildren) {
    const old = oldByKey.get(child.key);
    if (!old) {
      ops.push("insert:" + child.key);
    } else if (old.type !== child.type) {
      ops.push("replace:" + child.key);
    } else if (old.index < lastPlacedIndex) {
      ops.push("move:" + child.key);
    } else {
      ops.push("keep:" + child.key);
      lastPlacedIndex = old.index;
    }
  }

  for (const old of oldChildren) {
    if (!newKeys.has(old.key)) ops.push("remove:" + old.key);
  }
  return ops;
}`,
      explanation: "This mirrors React's `placeChild`: a reused child whose old position is to the left of the last child kept in place would end up out of order, so it must be re-inserted (moved). A key whose type changed cannot be reused, so it is a deletion plus an insertion. The second test shows the known trade-off: moving `d` to the front costs three moves, because the algorithm only scans forwards.",
    },
  ],

  quiz: [
    {
      id: "q-vdom-what",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is a React element?",
      options: ["A DOM node created by React", "A plain object describing a component or host element and its props", "A component class instance", "A fiber"],
      answer: 1,
      explanation: "Elements are lightweight immutable descriptions returned by components (via JSX). React compares them; it keeps instances and state in fibers, and DOM nodes are separate.",
    },
    {
      id: "q-type-change",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A `<Counter />` showing 3 is rendered inside `<div>`. After a state change the parent renders the same `<Counter />` inside `<section>` instead. What does the counter show?",
      code: { language: "tsx", code: `return wide ? <section><Counter /></section> : <div><Counter /></div>;` },
      options: ["3", "0 (its initial state)", "It throws an error", "It depends on the key of Counter"],
      answer: 1,
      explanation: "The parent element type changed from `div` to `section`, so React discards the whole subtree, including `Counter`'s state, and mounts a new one.",
    },
    {
      id: "q-index-key-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Each row has an uncontrolled `<input>`. After deleting the first row, the text typed in row 2 now appears in row 1. Why?",
      code: { language: "tsx", code: `{rows.map((row, i) => <Row key={i} label={row.label} />)}` },
      options: ["Inputs must be controlled", "Index keys tie identity to position, so row 1's instance now receives row 2's label but keeps its own DOM input", "React batches deletions", "The map callback needs to return a Fragment"],
      answer: 1,
      explanation: "After deletion, key 0 still exists, so React keeps the first instance (and its input DOM node) and just gives it new props. The last instance is deleted instead. Using `row.id` as key fixes it.",
    },
    {
      id: "q-key-reset",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Changing a component's `key` while keeping its type and position resets its state.",
      answer: true,
      explanation: "Key is part of identity. A new key means a new instance: React unmounts the old one and mounts a fresh one.",
    },
    {
      id: "q-moves",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A keyed list changes from `[a, b, c, d]` to `[d, a, b, c]`. Which children does React's placement algorithm mark as moved? (Select all that apply)",
      options: ["a", "b", "c", "d"],
      answers: [0, 1, 2],
      explanation: "`d` is visited first; its old index 3 becomes `lastPlacedIndex`. `a`, `b` and `c` have old indexes 0, 1, 2, all lower than 3, so each is moved. The algorithm is linear but not move-optimal.",
    },
  ],

  recap: [
    "Elements are plain objects; the 'virtual DOM' is the element tree components return.",
    "Reconciliation compares new elements to existing fibers and records minimal DOM changes.",
    "Different type at a position → unmount old subtree, mount new one (state lost).",
    "Keys match siblings across renders; without keys React matches by index.",
    "Moves are detected with `lastPlacedIndex`, a linear but not optimal strategy.",
    "Identity = position + type + key; change the key to reset state on purpose.",
  ],

  flashcards: [
    { id: "fc-element", kind: "definition", front: "What is a React element?", back: "An immutable plain object `{ type, key, props }` describing UI, created by JSX." },
    { id: "fc-heuristics", kind: "concept", front: "React's two diffing heuristics?", back: "1) Different types → different trees (replace). 2) Keys identify siblings across renders." },
    { id: "fc-identity", kind: "concept", front: "What determines whether a component keeps its state?", back: "Same type, same key, same position in the parent. Change any of them and it remounts." },
    { id: "fc-index-key", kind: "mistake", front: "Why is `key={index}` risky?", back: "Identity follows position, so inserting, deleting or reordering items attaches state to the wrong rows." },
    { id: "fc-reset", kind: "syntax", front: "How do you reset a component's state when `userId` changes?", back: "Render it with `key={userId}`." },
  ],

  references: [
    { label: "react.dev: Preserving and Resetting State", url: "https://react.dev/learn/preserving-and-resetting-state" },
    { label: "react.dev: Rendering Lists (keys)", url: "https://react.dev/learn/rendering-lists" },
    { label: "legacy.reactjs.org: Reconciliation", url: "https://legacy.reactjs.org/docs/reconciliation.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const renderingLifecycleAndReconciliation: Module = {
  slug: "rendering-lifecycle-and-reconciliation",
  title: "Rendering Lifecycle, Virtual DOM and Reconciliation",
  level: "intermediate",
  introduction: `You can already build components with state, effects and context. This module opens the box: what React does between a \`setState\` call and the pixels changing. You will learn the trigger → render → commit cycle, exactly which components re-render and when effects run, and how reconciliation compares element trees using types and keys to decide what to keep, move, create or destroy.`,
  objectives: [
    "Describe the render and commit phases and the order of effects",
    "Predict re-render cascades and where they stop",
    "Explain the virtual DOM and React's O(n) diffing heuristics",
    "Control component identity with types and keys to preserve or reset state",
  ],
  lessons: [renderingLifecycle, virtualDomAndReconciliation],
  quiz: [
    {
      id: "m10-phases",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which phase may run several times, be paused or be discarded without any visible effect?",
      options: ["Commit", "Render", "Layout effects", "Paint"],
      answer: 1,
      explanation: "The render phase is pure and interruptible; React can restart or drop it. Commit is synchronous and happens once per visible update.",
    },
    {
      id: "m10-cascade",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A theme toggle's state lives in `App`, the root. Every component in the app re-renders when it changes. What is the most direct structural fix?",
      options: ["Use index keys", "Move the state into the component that needs it (or provide it via context to only its consumers)", "Wrap App in useLayoutEffect", "Use a class component for App"],
      answer: 1,
      explanation: "State updates re-render the owner and its whole subtree. Placing state lower, or splitting it out so only consumers subscribe, shrinks the cascade before any memoisation is needed.",
    },
    {
      id: "m10-key",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Fill the gap so that `ProfileForm` starts empty every time a different user is selected: `<ProfileForm ___={user.id} user={user} />`",
      options: ["id", "key", "ref", "name"],
      answer: 1,
      explanation: "`key` is part of a component's identity. A new key means a new instance with fresh state.",
    },
    {
      id: "m10-effect-timing",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`useEffect` callbacks run after the browser has painted the committed update.",
      answer: true,
      explanation: "Passive effects are flushed after paint (unless a later synchronous update forces them earlier). Layout effects run before paint.",
    },
    {
      id: "m10-inline-component",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Typing in this input loses focus after every keystroke. Why?",
      code: { language: "tsx", code: `function Search() {\n  const [q, setQ] = useState("");\n  const Input = () => <input value={q} onChange={(e) => setQ(e.target.value)} />;\n  return <Input />;\n}` },
      options: ["Controlled inputs always lose focus", "`Input` is a new component type on every render, so React remounts it", "`setQ` is asynchronous", "The input needs a key"],
      answer: 1,
      explanation: "Each render defines a new `Input` function. The type differs from the previous render, so React unmounts the old input and mounts a new DOM node, which has no focus. Define it outside, or just inline the `<input>`.",
    },
  ],
  assignment: {
    title: "Instrument and explain a re-render cascade",
    brief: "Build a small app (list with filter, selected-item panel and header) and instrument every component to log renders and effects. Then predict, observe and explain the logs for several interactions, and fix one identity bug using keys.",
    requirements: [
      "Every component logs `render <Name>` in its body and `effect <Name>` / `cleanup <Name>` in a `useEffect`",
      "Write down your predicted log for: typing in the filter, selecting an item, prepending an item",
      "Use index keys first, reproduce the state-on-wrong-row bug with a per-row checkbox, then fix it with stable ids",
      "Use `key={selected.id}` to reset a notes field in the detail panel when the selection changes",
    ],
    acceptanceCriteria: [
      "Observed logs match your predictions (or you explain each difference)",
      "Logs show child effects before parent effects on mount",
      "With stable keys, prepending an item keeps every checkbox on its original row",
      "Switching selection clears the notes field without an extra effect",
    ],
    stretchGoals: ["Wrap one child in `React.memo` and show the cascade stopping there in the React DevTools Profiler"],
  },
  summary: [
    "React updates follow trigger → render → commit, with layout effects before paint and passive effects after.",
    "A state change re-renders its owner and all descendants unless they bail out.",
    "The virtual DOM is the element tree; reconciliation diffs it in O(n) using types and keys.",
    "Component identity is position + type + key, which decides whether state is kept or reset.",
  ],
};

export default renderingLifecycleAndReconciliation;
