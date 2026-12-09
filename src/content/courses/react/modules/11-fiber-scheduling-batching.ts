import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: Fiber architecture (curriculum item 24)                             */
/* -------------------------------------------------------------------------- */

const fiberArchitecture: Lesson = {
  slug: "fiber-architecture",
  title: "Fiber Architecture: React's Interruptible Work Loop",
  level: "advanced",
  minutes: 35,
  summary: "Understand why React 16 replaced the recursive stack reconciler with Fiber: a linked tree of units of work that can be paused, resumed, prioritised and double-buffered.",
  objectives: [
    "Explain the limitation of the legacy stack reconciler",
    "Describe a fiber node and its child, sibling, return and alternate pointers",
    "Trace the work loop through beginWork and completeWork",
    "Explain double buffering with the current and work-in-progress trees",
    "Connect Fiber to features it enables: time slicing, Suspense and transitions",
  ],
  keyConcepts: ["Stack reconciler (legacy)", "Fiber node", "child / sibling / return", "Unit of work", "beginWork / completeWork", "current vs workInProgress", "alternate", "Effect flags"],

  what: `**Fiber** is the reconciliation engine React has used since **React 16 (2017)**. The name refers both to the engine and to its core data structure: a **fiber** is a plain JavaScript object that represents one component instance or host element (\`<div>\`) together with its props, state, effects and pointers to related fibers.

Instead of walking the component tree with recursive function calls, React walks a **linked tree of fibers** with a loop. Each fiber is a *unit of work*. Because the position in the tree is stored in a variable rather than on the JavaScript call stack, React can stop after any unit, let the browser do something else, and continue later, or throw the unfinished work away.`,

  why: `Before Fiber, React 15's **stack reconciler** rendered recursively: \`mountComponent\` called children's \`mountComponent\`, which called theirs, and so on. Once an update started it had to run to the end, because the only record of "where we are" was the call stack. A large update could block the main thread for hundreds of milliseconds, so typing, animations and clicks stuttered.

Fiber solves that by making rendering **incremental and interruptible**. That foundation enables:

- **Time slicing**: render in small chunks and yield to the browser between them.
- **Priorities**: a keystroke can interrupt a slow list render (transitions).
- **Suspense**: a subtree can pause while waiting for data or code and resume later.
- **Error boundaries** and returning arrays/fragments, which were awkward in the recursive design.`,

  how: `Every fiber has three tree pointers: **\`child\`** (first child), **\`sibling\`** (next sibling) and **\`return\`** (parent, the fiber to "return" to when done). This turns the tree into a structure that a loop can walk depth-first without recursion.

The **work loop** keeps a single variable, \`workInProgress\`, pointing at the next fiber to process:

1. **beginWork(fiber)**: render the component (call the function, process state updates), reconcile its children against the new elements and return the first child fiber.
2. If there is no child, **completeWork** the fiber: create or diff the DOM node for host components and bubble flags up. Then move to its \`sibling\`; if there is none, go up via \`return\` and complete the parent, and so on.
3. In concurrent mode, after each unit the loop checks \`shouldYield()\`. If the time slice is used up it returns, leaving \`workInProgress\` pointing where to resume.

React keeps **two** fiber trees: \`current\` (what is on screen) and **work-in-progress** (being built). Each fiber's **\`alternate\`** points to its counterpart. Committing is a pointer swap: \`root.current = finishedWork\`.`,

  subtopics: [
    {
      title: "The legacy stack reconciler (React ≤ 15)",
      body: `The stack reconciler rendered by recursion. Each composite component instance called \`render()\` and then recursively reconciled its children. This was simple, but:

- the work for one update was **indivisible**; there was nowhere to save progress;
- all updates had the **same priority**, so a large background re-render delayed input handling;
- the deep recursion made features such as returning multiple children from \`render\` and catching render errors hard to add.

React 16 shipped the Fiber rewrite with the same public API, so most applications upgraded without code changes. Concurrent features built on it arrived later: opt-in with \`createRoot\` in **React 18**.`,
    },
    {
      title: "Anatomy of a fiber node",
      body: `A simplified fiber (React's real one has more fields):

| Field | Meaning |
|---|---|
| \`tag\` | kind: FunctionComponent, HostComponent (\`div\`), HostText, SuspenseComponent… |
| \`type\`, \`key\` | the element's type and key, used by reconciliation |
| \`stateNode\` | the DOM node (host fibers) or class instance |
| \`child\`, \`sibling\`, \`return\` | tree pointers |
| \`pendingProps\`, \`memoizedProps\` | props for this render vs last committed props |
| \`memoizedState\` | for function components: the linked list of hooks |
| \`updateQueue\` | pending updates / effect list for this fiber |
| \`flags\`, \`subtreeFlags\` | side effects to perform in commit (Placement, Update, Deletion, Passive…) |
| \`lanes\`, \`childLanes\` | pending update priorities in this fiber and below |
| \`alternate\` | the corresponding fiber in the other tree |

Hooks are stored **in order** in \`memoizedState\`, which is the mechanical reason hooks must be called in the same order on every render.`,
      code: {
        language: "typescript",
        code: `interface Fiber {
  tag: number;
  type: unknown;
  key: string | null;
  stateNode: unknown;
  return: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;
  pendingProps: unknown;
  memoizedProps: unknown;
  memoizedState: unknown;   // hooks linked list for function components
  flags: number;
  subtreeFlags: number;
  lanes: number;
  childLanes: number;
  alternate: Fiber | null;
}`,
      },
    },
    {
      title: "beginWork and completeWork",
      body: `The traversal has two halves per fiber:

- **beginWork** runs on the way *down*. It decides whether the fiber can bail out (no pending lanes, same props, no context change). Otherwise it renders the component and reconciles children, creating or reusing child fibers.
- **completeWork** runs on the way *up*, after all children are done. For host components it creates the DOM node (on mount) and appends the children's DOM nodes to it, or computes an update payload (on update). It also merges children's flags into \`subtreeFlags\`, so the commit can skip subtrees with nothing to do.

So the DOM tree for a new subtree is built **off-screen** bottom-up during completion and inserted in one operation during commit.`,
    },
    {
      title: "Double buffering: current and work-in-progress",
      body: `Borrowed from graphics: draw the next frame in a back buffer, then swap. React clones fibers from \`current\` into the work-in-progress tree (\`createWorkInProgress\` reuses the \`alternate\` object when it exists, so allocations are amortised). If a render is interrupted or thrown away, \`current\` is untouched and the screen stays consistent.

After a successful commit, \`root.current\` points to the finished tree; the old current tree becomes the pool of alternates for the next render. At most two versions of each fiber exist.`,
    },
    {
      title: "Synchronous vs concurrent work loops",
      body: `React has two loops with the same body:

\`\`\`js
function workLoopSync() {
  while (workInProgress !== null) performUnitOfWork(workInProgress);
}
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) performUnitOfWork(workInProgress);
}
\`\`\`

Urgent updates (for example a click) use the sync loop. Transitions and other non-urgent updates use the concurrent loop, which yields when the current time slice (about 5 ms by default) runs out. The **commit** phase is always synchronous: half-applied DOM changes would be visible to the user.`,
    },
  ],

  syntax: {
    body: "Fiber is internal; there is no public API. You can peek at fibers in development via the DOM node's internal key, which is useful for understanding but never for production code.",
    code: {
      language: "javascript",
      code: `// In the browser console of a React 19 dev build:
const el = document.querySelector("#root button");
const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
const fiber = el[key];
console.log(fiber.type, fiber.return.type, fiber.memoizedProps);`,
    },
  },

  examples: [
    {
      id: "build-fiber-links",
      title: "Turning a tree into child/sibling/return links",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function build(element, parent = null) {
  const fiber = { type: element.type, child: null, sibling: null, return: parent };
  let previous = null;
  for (const childElement of element.children) {
    const childFiber = build(childElement, fiber);
    if (previous === null) fiber.child = childFiber;   // first child
    else previous.sibling = childFiber;                // later children chain
    previous = childFiber;
  }
  return fiber;
}

const root = build({ type: "App", children: [
  { type: "Header", children: [] },
  { type: "Main", children: [{ type: "List", children: [] }] },
] });

console.log(root.child.type);                       // first child
console.log(root.child.sibling.type);               // its sibling
console.log(root.child.sibling.child.return.return.type); // up two levels
console.log(root.child.child);                      // Header has no child`,
      expectedOutput: `Header
Main
App
null`,
      explanation: "A parent only points at its *first* child; the other children hang off the `sibling` chain, and every fiber can reach its parent through `return`. With just these three pointers a loop can visit the whole tree depth-first and always knows how to continue, without keeping anything on the call stack.",
    },
    {
      id: "work-loop",
      title: "The work loop: begin on the way down, complete on the way up",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function build(el, parent = null) {
  const f = { type: el.type, child: null, sibling: null, return: parent };
  let prev = null;
  for (const c of el.children) {
    const cf = build(c, f);
    if (prev) prev.sibling = cf; else f.child = cf;
    prev = cf;
  }
  return f;
}

function performUnitOfWork(fiber, log) {
  log.push("begin " + fiber.type);            // beginWork
  if (fiber.child) return fiber.child;
  let node = fiber;
  while (node) {
    log.push("complete " + node.type);        // completeWork
    if (node.sibling) return node.sibling;
    node = node.return;
  }
  return null;
}

const root = build({ type: "App", children: [
  { type: "Header", children: [] },
  { type: "Main", children: [{ type: "List", children: [] }] },
] });

const log = [];
let workInProgress = root;
while (workInProgress !== null) {             // workLoopSync
  workInProgress = performUnitOfWork(workInProgress, log);
}
console.log(log.join("\\n"));`,
      expectedOutput: `begin App
begin Header
complete Header
begin Main
begin List
complete List
complete Main
complete App`,
      explanation: "No recursion: the loop only remembers `workInProgress`. A fiber completes once all of its children have completed, which is why `App` completes last and why host DOM nodes can be assembled bottom-up during completion.",
    },
    {
      id: "interruptible",
      title: "Interrupting and resuming between units of work",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function build(el, parent = null) {
  const f = { type: el.type, child: null, sibling: null, return: parent };
  let prev = null;
  for (const c of el.children) {
    const cf = build(c, f);
    if (prev) prev.sibling = cf; else f.child = cf;
    prev = cf;
  }
  return f;
}
function performUnitOfWork(fiber, log) {
  log.push("begin " + fiber.type);
  if (fiber.child) return fiber.child;
  let node = fiber;
  while (node) {
    log.push("complete " + node.type);
    if (node.sibling) return node.sibling;
    node = node.return;
  }
  return null;
}

const root = build({ type: "App", children: [
  { type: "Header", children: [] },
  { type: "Main", children: [{ type: "List", children: [] }] },
] });

let workInProgress = root;
const log = [];
let frame = 0;
// Each "frame" may process at most 2 units, like a 5 ms time slice.
while (workInProgress !== null) {
  frame++;
  let budget = 2;
  while (workInProgress !== null && budget-- > 0) {   // workLoopConcurrent
    workInProgress = performUnitOfWork(workInProgress, log);
  }
  const status = workInProgress ? "yield, resume at " + workInProgress.type : "done";
  console.log("frame " + frame + ": " + log.splice(0).join(", ") + " (" + status + ")");
}`,
      expectedOutput: `frame 1: begin App, begin Header, complete Header (yield, resume at Main)
frame 2: begin Main, begin List, complete List, complete Main, complete App (done)`,
      explanation: "Because progress lives in the `workInProgress` variable, the loop can stop between any two units and pick up exactly where it left off. Between frames the browser can paint and handle input. If a higher-priority update arrived meanwhile, React could instead discard this work-in-progress tree and start again.",
    },
    {
      id: "double-buffering",
      title: "Double buffering with alternates",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createWorkInProgress(current) {
  let wip = current.alternate;
  if (wip === null) {                 // first update: allocate the twin
    wip = { type: current.type, state: null, alternate: current };
    current.alternate = wip;
  }
  wip.state = current.state;          // start from what is on screen
  return wip;
}

const firstFiber = { type: "Counter", state: 1, alternate: null };
const root = { current: firstFiber };

const wip = createWorkInProgress(root.current);
wip.state = 2;                        // render work happens on the copy
console.log("on screen:", root.current.state, "| in progress:", wip.state);

root.current = wip;                   // commit = swap the pointer
console.log("on screen:", root.current.state);

const next = createWorkInProgress(root.current);
console.log("next render reuses the old fiber:", next === firstFiber);`,
      expectedOutput: `on screen: 1 | in progress: 2
on screen: 2
next render reuses the old fiber: true`,
      explanation: "Render work never mutates the tree that is on screen. If a render is abandoned, nothing visible changed. Committing swaps `root.current`, and the previous tree becomes the recycled work-in-progress for the next render, so React allocates at most two fibers per component.",
    },
  ],

  internals: `### Where things live in React's source

- \`ReactFiberWorkLoop\`: \`performWorkOnRoot\`, \`renderRootSync\` / \`renderRootConcurrent\`, \`workLoopSync\` / \`workLoopConcurrent\`, \`performUnitOfWork\`, \`completeUnitOfWork\`, \`commitRoot\`.
- \`ReactFiberBeginWork\`: \`beginWork\` switches on \`fiber.tag\` (\`updateFunctionComponent\`, \`updateHostComponent\`, \`updateSuspenseComponent\`…).
- \`ReactFiberCompleteWork\`: \`completeWork\` creates DOM instances and bubbles \`subtreeFlags\`.
- \`ReactFiberHooks\`: \`renderWithHooks\` sets the current dispatcher and walks the hook list in \`memoizedState\`.
- \`ReactChildFiber\`: child reconciliation (the keyed diff from the previous module).

### Bailouts make most renders cheap

\`beginWork\` first checks whether \`oldProps === newProps\` (same object), no context changed and \`fiber.lanes\` has nothing to do at the current render priority. If so it **bails out**; if \`childLanes\` is also empty it returns \`null\` and the entire subtree is skipped without visiting any child fiber. This is why parent-caused re-renders stop at a child whose element object did not change (for example \`children\` passed through from above).

### Commit sub-phases

\`commitRoot\` runs *before mutation* (\`getSnapshotBeforeUpdate\`), *mutation* (DOM operations, ref detach), swaps \`root.current\`, runs *layout* (layout effects, ref attach) and schedules *passive* effects. It walks only subtrees whose \`subtreeFlags\` are non-zero.

> [!NOTE]
> These names are implementation details that change between versions (React 18 replaced the old "effect list" with \`subtreeFlags\`). The concepts (linked fibers, begin/complete, two trees, interruptible render, atomic commit) are stable.`,

  mistakes: [
    {
      title: "Believing concurrent rendering makes rendering itself faster",
      explanation: "Fiber does not make a slow component cheaper. It lets React *interleave* that work with more urgent work. A component that takes 200 ms still costs 200 ms of CPU; fix the algorithm or memoise it.",
    },
    {
      title: "Relying on render running exactly once per commit",
      explanation: "With interruptible rendering a component may render, be discarded, and render again before anything commits. Mutating external variables in render (counters, caches without care) produces wrong results.",
      wrong: { language: "tsx", code: `let renders = 0;\nfunction Row({ item }: { item: Item }) {\n  renders++; // counts discarded renders too\n  return <li>{item.name}</li>;\n}` },
      right: { language: "tsx", code: `function Row({ item }: { item: Item }) {\n  useEffect(() => {\n    metrics.increment("row-committed"); // once per commit\n  });\n  return <li>{item.name}</li>;\n}` },
    },
    {
      title: "Calling hooks conditionally",
      explanation: "Hooks are stored by call order in the fiber's `memoizedState` linked list. A conditional hook shifts every later hook onto the wrong slot. The rule of hooks is a direct consequence of this data structure.",
      wrong: { language: "tsx", code: `if (isAdmin) {\n  const [tab, setTab] = useState("users");\n}\nconst [query, setQuery] = useState("");` },
      right: { language: "tsx", code: `const [tab, setTab] = useState("users");\nconst [query, setQuery] = useState("");\n// use tab only when isAdmin` },
    },
    {
      title: "Reading fiber internals in application code",
      explanation: "Keys such as `__reactFiber$...` and fiber field names are private and change between versions. Use them only for learning or devtools-style debugging, never in production logic.",
    },
  ],

  bestPractices: [
    "Keep render pure and idempotent so interrupted or repeated renders are harmless.",
    "Pass stable element objects (for example via `children`) to let React bail out of subtrees cheaply.",
    "Break genuinely heavy computations out of render or memoise them; concurrency only schedules work, it does not remove it.",
    "Use the React DevTools Profiler to see which fibers rendered and why, instead of reasoning only from source.",
    "Call hooks unconditionally at the top level; their storage is an ordered list on the fiber.",
  ],

  interview: [
    {
      question: "What problem did React Fiber solve?",
      answer: "The React 15 stack reconciler rendered recursively, so an update could not be paused: progress lived on the call stack. Long updates blocked input and animation. Fiber represents the tree as linked fibers processed by a loop, so React can split work into units, yield to the browser, prioritise updates, abort and restart work, and add features like Suspense and error boundaries.",
      level: "intermediate",
    },
    {
      question: "What are child, sibling and return on a fiber, and why not an array of children?",
      answer: "`child` points to the first child, `sibling` to the next sibling, `return` to the parent. This singly-linked shape lets a loop walk depth-first with O(1) state (the current fiber) and resume from any fiber, and it is cheap to rebuild during reconciliation. An array would still need a recursion stack or explicit stack to remember where to continue.",
      level: "advanced",
    },
    {
      question: "Explain the current and work-in-progress trees.",
      answer: "`current` reflects what is on screen. Renders build a work-in-progress tree by cloning fibers through their `alternate` pointer. If rendering is interrupted or aborted, `current` is untouched. On commit, React applies DOM mutations and sets `root.current` to the finished tree; the old tree becomes the alternates reused next time. This is double buffering.",
      level: "advanced",
    },
    {
      question: "Can the commit phase be interrupted?",
      answer: "No. Render can be split and yielded, but commit runs synchronously to completion so the user never sees a partially applied update and so layout effects observe a consistent DOM. Passive effects are deferred until after paint, which is the only part that runs later.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "build-fiber-tree",
      title: "Link a fiber tree",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `buildFiber(element, parent = null)` that converts `{ type, children: [...] }` into fibers `{ type, child, sibling, return }`. `child` is the first child fiber (or `null`), each child's `sibling` is the next child (or `null`) and every fiber's `return` is its parent fiber (or `null` for the root).",
      requirements: ["Return a fiber object for the root", "Link only the first child via `child`", "Chain later children via `sibling`", "Set `return` on every fiber"],
      input: "buildFiber({ type: 'A', children: [{ type: 'B', children: [] }, { type: 'C', children: [] }] }).child.sibling.type",
      expectedOutput: "'C'",
      starter: `function buildFiber(element, parent = null) {
  const fiber = { type: element.type, child: null, sibling: null, return: parent };
  // Build the children and link them.
  return fiber;
}
`,
      hints: [
        "Loop over `element.children`, building each child with `buildFiber(child, fiber)`.",
        "Keep a `previous` variable: the first child goes into `fiber.child`, later ones into `previous.sibling`.",
      ],
      tests: [
        { description: "first child", call: "buildFiber({ type: 'A', children: [{ type: 'B', children: [] }, { type: 'C', children: [] }] }).child.type", expected: "B" },
        { description: "sibling chain", call: "buildFiber({ type: 'A', children: [{ type: 'B', children: [] }, { type: 'C', children: [] }] }).child.sibling.type", expected: "C" },
        { description: "last sibling is null", call: "buildFiber({ type: 'A', children: [{ type: 'B', children: [] }] }).child.sibling", expected: null },
        { description: "return pointers", call: "buildFiber({ type: 'A', children: [{ type: 'B', children: [{ type: 'D', children: [] }] }] }).child.child.return.return.type", expected: "A" },
        { description: "root has no parent", call: "buildFiber({ type: 'A', children: [] }).return", expected: null, hidden: true },
      ],
      solution: `function buildFiber(element, parent = null) {
  const fiber = { type: element.type, child: null, sibling: null, return: parent };
  let previous = null;
  for (const childElement of element.children) {
    const childFiber = buildFiber(childElement, fiber);
    if (previous === null) fiber.child = childFiber;
    else previous.sibling = childFiber;
    previous = childFiber;
  }
  return fiber;
}`,
      explanation: "Reconciliation in React builds exactly this structure: `reconcileChildrenArray` creates child fibers, sets each one's `return` to the parent, links them through `sibling`, and returns the first one, which becomes `fiber.child`.",
    },
    {
      kind: "code",
      id: "sliced-work-loop",
      title: "A time-sliced work loop",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`renderInSlices(tree, budget)\` that walks a \`{ type, children }\` tree in fiber order **without recursion during the walk** and returns an array of slices. Each slice is an array of log entries (\`"begin X"\` / \`"complete X"\`) produced by at most \`budget\` calls to \`performUnitOfWork\`. A unit of work begins one fiber; if it has no child it also completes it and any ancestors that become finished, stopping at the next sibling.

You may build fibers recursively first (see the previous exercise); the traversal itself must be a loop.`,
      requirements: ["Build linked fibers", "Implement performUnitOfWork with begin/complete logging", "Process at most `budget` units per slice", "Return the list of slices"],
      input: "renderInSlices({ type: 'A', children: [{ type: 'B', children: [] }] }, 1)",
      expectedOutput: "[[\"begin A\"], [\"begin B\", \"complete B\", \"complete A\"]]",
      starter: `function renderInSlices(tree, budget) {
  const slices = [];
  // 1. Build fibers with child/sibling/return.
  // 2. Loop: run up to \`budget\` units, push the slice, repeat until done.
  return slices;
}
`,
      hints: [
        "`performUnitOfWork(fiber, log)` logs begin, returns `fiber.child` if any; otherwise climbs with `return`, logging complete, until it finds a `sibling`.",
        "Keep `let next = rootFiber` and an outer `while (next)` loop; inside, an inner loop with a counter up to `budget`.",
        "Push a fresh array for each slice, e.g. `const log = []; ... slices.push(log)`.",
      ],
      tests: [
        { description: "budget 1 on two fibers", call: "renderInSlices({ type: 'A', children: [{ type: 'B', children: [] }] }, 1)", expected: [["begin A"], ["begin B", "complete B", "complete A"]] },
        {
          description: "budget 2 on a wider tree",
          call: "renderInSlices({ type: 'App', children: [{ type: 'Header', children: [] }, { type: 'Main', children: [{ type: 'List', children: [] }] }] }, 2)",
          expected: [["begin App", "begin Header", "complete Header"], ["begin Main", "begin List", "complete List", "complete Main", "complete App"]],
        },
        {
          description: "large budget fits in one slice",
          call: "renderInSlices({ type: 'A', children: [{ type: 'B', children: [] }, { type: 'C', children: [] }] }, 100)",
          expected: [["begin A", "begin B", "complete B", "begin C", "complete C", "complete A"]],
        },
        { description: "single fiber", call: "renderInSlices({ type: 'Solo', children: [] }, 3)", expected: [["begin Solo", "complete Solo"]], hidden: true },
      ],
      solution: `function renderInSlices(tree, budget) {
  function build(el, parent) {
    const f = { type: el.type, child: null, sibling: null, return: parent };
    let prev = null;
    for (const c of el.children) {
      const cf = build(c, f);
      if (prev) prev.sibling = cf; else f.child = cf;
      prev = cf;
    }
    return f;
  }
  function performUnitOfWork(fiber, log) {
    log.push("begin " + fiber.type);
    if (fiber.child) return fiber.child;
    let node = fiber;
    while (node) {
      log.push("complete " + node.type);
      if (node.sibling) return node.sibling;
      node = node.return;
    }
    return null;
  }

  const slices = [];
  let next = build(tree, null);
  while (next) {
    const log = [];
    let units = 0;
    while (next && units < budget) {
      next = performUnitOfWork(next, log);
      units++;
    }
    slices.push(log);
  }
  return slices;
}`,
      explanation: "This is `workLoopConcurrent` with `shouldYield()` replaced by a unit counter. All state needed to resume is the single `next` pointer, so the outer loop can stop at any slice boundary. React's real loop checks elapsed time (about 5 ms) instead of counting units, and between slices the Scheduler gives the browser a chance to paint and dispatch input.",
    },
  ],

  quiz: [
    {
      id: "q-fiber-version",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which React version first shipped the Fiber reconciler?",
      options: ["React 15", "React 16", "React 18", "React 19"],
      answer: 1,
      explanation: "React 16 (2017) replaced the stack reconciler with Fiber. Concurrent features built on it became generally available with `createRoot` in React 18.",
    },
    {
      id: "q-fiber-pointers",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A fiber `List` has children `A`, `B`, `C`. Which pointer path reaches `C` from `List`?",
      options: ["List.children[2]", "List.child.sibling.sibling", "List.sibling.sibling", "List.child.child.child"],
      answer: 1,
      explanation: "A parent points only to its first child; the remaining children are reached through the `sibling` chain.",
    },
    {
      id: "q-complete-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "For the tree `A > [B > [C], D]`, in which order do fibers *complete*?",
      options: ["A, B, C, D", "C, B, D, A", "C, D, B, A", "D, C, B, A"],
      answer: 1,
      explanation: "A fiber completes after all its children: C completes, then B (no siblings below), then the walk moves to B's sibling D which completes, and finally A.",
    },
    {
      id: "q-commit-interrupt",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In concurrent rendering, React may yield to the browser in the middle of the commit phase.",
      answer: false,
      explanation: "Only the render phase is interruptible. The commit applies all DOM mutations and layout effects synchronously.",
    },
    {
      id: "q-alternate",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which fiber field links a fiber in the current tree to its counterpart in the work-in-progress tree?",
      accepted: ["alternate", "fiber.alternate"],
      explanation: "`alternate` connects the two versions of a fiber, enabling double buffering and reuse of fiber objects between renders.",
    },
  ],

  recap: [
    "Fiber (React 16+) replaced the recursive stack reconciler with a loop over linked fibers.",
    "Each fiber has `child`, `sibling` and `return` pointers plus props, state (hooks list), flags and lanes.",
    "`beginWork` renders and reconciles on the way down; `completeWork` builds DOM and bubbles flags on the way up.",
    "The concurrent loop yields between units; the commit is always synchronous.",
    "`current` and work-in-progress trees are linked by `alternate`; commit swaps `root.current`.",
  ],

  flashcards: [
    { id: "fc-fiber", kind: "definition", front: "What is a fiber?", back: "A JS object representing one component/host element: type, props, state, effects, lanes and `child`/`sibling`/`return`/`alternate` pointers. A unit of work." },
    { id: "fc-stack", kind: "concept", front: "Why couldn't the stack reconciler be interrupted?", back: "Its progress lived on the JS call stack of recursive calls; there was no way to save and resume it." },
    { id: "fc-double", kind: "concept", front: "What is double buffering in React?", back: "Rendering into a work-in-progress tree while `current` stays on screen, then swapping `root.current` at commit." },
    { id: "fc-hooks-order", kind: "interview", front: "Why must hooks be called in the same order?", back: "They are stored as an ordered linked list on the fiber's `memoizedState`; order is the only way React matches calls to slots." },
  ],

  references: [
    { label: "React repository: react-reconciler", url: "https://github.com/facebook/react/tree/main/packages/react-reconciler" },
    { label: "acdlite/react-fiber-architecture", url: "https://github.com/acdlite/react-fiber-architecture" },
    { label: "react.dev: React 18 release (concurrent React)", url: "https://react.dev/blog/2022/03/29/react-v18" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Scheduling and concurrent rendering (curriculum item 25)            */
/* -------------------------------------------------------------------------- */

const schedulingAndConcurrentRendering: Lesson = {
  slug: "scheduling-and-concurrent-rendering",
  title: "Scheduling and Concurrent Rendering: Lanes, Transitions and Time Slicing",
  level: "advanced",
  minutes: 40,
  summary: "Learn how React prioritises updates with lanes, slices rendering into short tasks with its Scheduler, and how useTransition and useDeferredValue let urgent input interrupt slow renders.",
  objectives: [
    "Explain urgent vs non-urgent updates and why they need different priorities",
    "Describe how lanes encode update priority as bitmasks",
    "Explain how the Scheduler time-slices work and yields to the browser",
    "Use startTransition, useTransition and useDeferredValue correctly",
    "Recognise what concurrent rendering does not fix",
  ],
  keyConcepts: ["Concurrent rendering", "Lanes", "Event priority", "Scheduler package", "Time slicing", "shouldYield", "startTransition / useTransition", "useDeferredValue", "Starvation"],

  what: `**Scheduling** is how React decides *which* pending update to render *when*. Since **React 18**, roots created with \`createRoot\` support **concurrent rendering**: React can prepare several versions of the UI, work on a low-priority render in small slices, and abandon it if something more urgent happens.

Two pieces cooperate:

- **Lanes**: inside the reconciler, every update gets a priority lane (a bit in a bitmask). React always renders the highest-priority lanes first.
- **The Scheduler** (the \`scheduler\` npm package): a cooperative task queue that runs React's render work in short chunks and yields to the browser between them.

You control priorities with **transitions** (\`startTransition\`, \`useTransition\`) and **deferred values** (\`useDeferredValue\`).`,

  why: `Not all updates are equally urgent. When a user types in a search box, the characters must appear immediately; the filtered list of 10,000 rows can lag slightly. Before React 18 every update was handled synchronously at the same priority, so a slow list render made typing stutter, and developers reached for debouncing, which delays even fast machines.

With concurrent rendering:

- typing updates the input at **high priority** and the list render runs as a **transition** that is interrupted by every new keystroke and restarted with the latest value;
- slow navigations keep showing the current page (with a pending indicator) instead of flashing a loading spinner;
- background work never blocks the main thread for longer than a few milliseconds at a time.`,

  how: `1. **An update gets a lane.** React picks a lane from context: a discrete event like \`click\` or \`keydown\` → \`SyncLane\`; continuous events like \`mousemove\`/\`scroll\` → \`InputContinuousLane\`; updates outside events (timers, fetch callbacks) → \`DefaultLane\`; updates inside \`startTransition\` → one of the \`TransitionLanes\`.
2. **The root collects pending lanes** (\`root.pendingLanes\`, a bitmask) and \`getNextLanes\` chooses the highest-priority ones to render next.
3. **Sync lanes render synchronously** (flushed in a microtask, not time-sliced). Other lanes are scheduled as a Scheduler task.
4. **The Scheduler runs tasks** from a priority queue ordered by expiration time. React's concurrent work loop checks \`shouldYield()\` after each fiber; once the slice (about 5 ms) is used up, it returns and the Scheduler posts a new macrotask (via \`MessageChannel\`) to continue, letting the browser paint and handle input in between.
5. **Interruption.** If a higher-priority update arrives while a transition is rendering, React stops, renders and commits the urgent update, then restarts the transition from the new state.
6. **Starvation guard.** Each lane gets an expiration time; a lane that has waited too long is treated as expired and rendered synchronously so it cannot be postponed forever.`,

  subtopics: [
    {
      title: "Urgent updates vs transitions",
      body: `React distinguishes:

- **Urgent updates**: direct feedback to an interaction (typing, clicking, pressing). Users expect them immediately.
- **Transition updates**: moving the UI from one view to another (results list, tab content, route). Users accept a short delay, and stale-but-responsive is better than frozen.

Wrapping a state update in \`startTransition\` marks it as a transition. Transition renders are interruptible, and if they suspend, React keeps the **previous** UI on screen instead of showing an already-revealed Suspense boundary's fallback.`,
      code: {
        language: "tsx",
        code: `import { startTransition } from "react";

function onTabClick(tab: Tab) {
  startTransition(() => {
    setActiveTab(tab); // non-urgent: interruptible, keeps old tab visible while rendering
  });
}`,
      },
    },
    {
      title: "useTransition and async actions (React 19)",
      body: `\`useTransition()\` returns \`[isPending, startTransition]\`. \`isPending\` becomes \`true\` immediately (an urgent update) while the transition renders, so you can show a subtle pending state.

Since **React 19**, the function passed to \`startTransition\` may be **async** (an *Action*): \`isPending\` stays true until the awaited work finishes and the resulting updates commit. State updates *after* an \`await\` must be wrapped in another \`startTransition\` to stay marked as transitions (a current limitation of async context tracking).

Transitions are not for controlled inputs: the text input's own value must update urgently, or typing would feel laggy.`,
      code: {
        language: "tsx",
        code: `function SaveButton({ draft }: { draft: Draft }) {
  const [isPending, startTransition] = useTransition();
  return (
    <button
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const saved = await saveDraft(draft);
          startTransition(() => setLastSaved(saved.updatedAt));
        })
      }
    >
      {isPending ? "Saving…" : "Save"}
    </button>
  );
}`,
      },
    },
    {
      title: "useDeferredValue",
      body: `\`useDeferredValue(value)\` gives you a version of a value that may *lag behind*. On an urgent update, React first re-renders with the **old** deferred value (fast, because memoised children can bail out), commits, then starts a background transition-priority render with the new value. If the value changes again before that finishes, the background render is abandoned and restarted.

Use it when you do not control the state update (for example the value comes in as a prop), or to keep an input responsive while an expensive child catches up. The expensive child must be memoised (\`React.memo\` or the React Compiler) for this to help. React 19 added an optional \`initialValue\` for the first render.`,
      code: {
        language: "tsx",
        code: `function Search({ query }: { query: string }) {
  const deferredQuery = useDeferredValue(query);
  const isStale = query !== deferredQuery;
  return (
    <div style={{ opacity: isStale ? 0.6 : 1 }}>
      <SlowResults query={deferredQuery} /> {/* SlowResults is memoised */}
    </div>
  );
}`,
      },
    },
    {
      title: "Lanes: priorities as bitmasks",
      body: `A **lane** is one bit of a 31-bit integer. Lower bits mean higher priority. Bitmasks make the hot operations single CPU instructions: merging pending work (\`a | b\`), checking for a priority (\`(lanes & lane) !== 0\`), and finding the highest-priority pending lane (\`lanes & -lanes\`, the lowest set bit).

Simplified order (real constants differ by version): **Sync** > **InputContinuous** > **Default** > **Transition** (16 lanes, so independent transitions can be tracked separately) > **Retry** (Suspense retries) > **Idle** > **Offscreen**.

Lanes replaced the older numeric *expiration time* model during React 17 development, because a single number could not express "render these specific batches together but not that one".`,
    },
    {
      title: "The Scheduler package and time slicing",
      body: `\`scheduler\` is a small standalone package React uses for cooperative multitasking on the main thread. It keeps a **min-heap** of tasks ordered by expiration time (start time + timeout for the priority: Immediate −1 ms, UserBlocking 250 ms, Normal 5 s, Low 10 s, Idle effectively never).

It runs tasks inside a macrotask posted with \`MessageChannel\` (not \`setTimeout\`, which is clamped to ≥ 4 ms when nested, and not \`requestIdleCallback\`, which fires too rarely). After each fiber React's work loop asks \`shouldYield()\`: if the slice has lasted about **5 ms**, it yields and the task continues in a fresh macrotask, so the browser can paint and run input handlers in between.

Concurrency here is **cooperative on one thread**: React never runs two renders in parallel; it interleaves them.`,
    },
  ],

  syntax: {
    body: "The public scheduling APIs are all in `react`.",
    code: {
      language: "tsx",
      code: `import { startTransition, useTransition, useDeferredValue } from "react";

startTransition(() => setPage("/reports"));            // outside components

const [isPending, startTransition] = useTransition();  // inside components
startTransition(() => setFilter(next));
startTransition(async () => { await save(); });        // React 19 Action

const deferred = useDeferredValue(value);              // lagging copy
const deferred2 = useDeferredValue(value, initialValue); // React 19`,
    },
  },

  examples: [
    {
      id: "lane-bitmasks",
      title: "Lanes as bitmasks",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simplified lane constants (real values vary between React versions)
const SyncLane            = 0b0000001;
const InputContinuousLane = 0b0000100;
const DefaultLane         = 0b0010000;
const TransitionLane      = 0b1000000;

const getHighestPriorityLane = (lanes) => lanes & -lanes; // lowest set bit

let pendingLanes = 0;
pendingLanes |= TransitionLane;   // a startTransition update
pendingLanes |= DefaultLane;      // a fetch callback update
pendingLanes |= SyncLane;         // a click

console.log(pendingLanes.toString(2));
console.log(getHighestPriorityLane(pendingLanes) === SyncLane);

pendingLanes &= ~SyncLane;        // sync work committed
console.log(getHighestPriorityLane(pendingLanes) === DefaultLane);
console.log((pendingLanes & TransitionLane) !== 0);`,
      expectedOutput: `1010001
true
true
true`,
      explanation: "Every pending priority is a bit. Merging updates is `|`, clearing finished work is `& ~lane`, and `lanes & -lanes` isolates the lowest set bit, which is the most urgent pending lane. React does these operations constantly, so making them single integer instructions matters.",
    },
    {
      id: "scheduler-heap",
      title: "Scheduler ordering by expiration time",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Scheduler priority timeouts (ms)
const TIMEOUT = { Immediate: -1, UserBlocking: 250, Normal: 5000, Low: 10000 };

function schedule(queue, name, priority, now) {
  queue.push({ name, expirationTime: now + TIMEOUT[priority], id: queue.length });
  // The real Scheduler uses a min-heap; sorting shows the same order.
  queue.sort((a, b) => a.expirationTime - b.expirationTime || a.id - b.id);
}

const q1 = [];
schedule(q1, "render list", "Normal", 0);
schedule(q1, "prefetch", "Low", 0);
schedule(q1, "input feedback", "UserBlocking", 0);
console.log("order:", q1.map((t) => t.name).join(", "));

// Starvation guard: an old Normal task eventually beats a new UserBlocking one.
const q2 = [];
schedule(q2, "old normal", "Normal", 0);            // expires at 5000
schedule(q2, "new input", "UserBlocking", 4900);    // expires at 5150
console.log("later:", q2.map((t) => t.name).join(", "));`,
      expectedOutput: `order: input feedback, render list, prefetch
later: old normal, new input`,
      explanation: "Ordering by *expiration time* rather than by raw priority gives urgent work a head start (short timeout) while guaranteeing that low-priority work is not postponed forever: as time passes, its expiration time becomes the earliest in the queue. React's lanes have a similar expiration mechanism.",
    },
    {
      id: "time-slicing",
      title: "Time slicing keeps input responsive",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simulated clock: each fiber costs 2 ms; slices are 5 ms.
// A keypress arrives at t=5 ms.
const SLICE = 5, COST = 2, INPUT_AT = 5;
const fibers = ["A", "B", "C", "D", "E", "F"];

function run(sliced) {
  let now = 0, i = 0, inputHandled = false;
  const log = [];
  while (i < fibers.length) {
    const start = now, done = [];
    while (i < fibers.length && (!sliced || now - start < SLICE)) {
      done.push(fibers[i++]);
      now += COST;
    }
    log.push("t=" + start + " render " + done.join(""));
    if (!inputHandled && now >= INPUT_AT) {   // browser gets the thread back
      log.push("t=" + now + " handle keypress");
      inputHandled = true;
      now += 1;
    }
  }
  return log.join(" | ");
}

console.log("sync:  ", run(false));
console.log("sliced:", run(true));`,
      expectedOutput: `sync:   t=0 render ABCDEF | t=12 handle keypress
sliced: t=0 render ABC | t=6 handle keypress | t=7 render DEF`,
      explanation: "Without slicing, the keypress waits until the whole render finishes (12 ms here, potentially hundreds in a real app). With slicing, React yields after about 5 ms and the browser handles the input at t=6. In real React the keypress would also schedule a higher-priority update, and the interrupted transition would restart with the new state instead of simply resuming.",
    },
    {
      id: "transition-search",
      title: "Real-world: responsive filtering with a transition",
      level: "real-world",
      language: "tsx",
      code: `function ProductSearch({ products }: { products: Product[] }) {
  const [text, setText] = useState("");          // urgent: drives the input
  const [query, setQuery] = useState("");        // non-urgent: drives the list
  const [isPending, startTransition] = useTransition();

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    setText(e.target.value);                     // SyncLane: input never lags
    startTransition(() => setQuery(e.target.value)); // TransitionLane
  }

  return (
    <>
      <input value={text} onChange={onChange} />
      {isPending && <span className="spinner" aria-label="Updating results" />}
      <ProductList products={products} query={query} />
    </>
  );
}

const ProductList = memo(function ProductList({ products, query }: Props) {
  const visible = products.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
  return <ul>{visible.map((p) => <ProductRow key={p.id} product={p} />)}</ul>;
});`,
      explanation: "Each keystroke produces two updates in different lanes. React renders and commits the urgent `text` update first, so the character appears immediately, then renders the list in the transition lane, yielding every few milliseconds. A new keystroke interrupts the in-progress list render, which restarts with the latest query. Unlike debouncing, a fast device shows results with no artificial delay.",
    },
  ],

  internals: `### From event to lane

React's root event listener sets the current *event priority* from the DOM event type (\`getEventPriority\`): discrete (click, keydown, input) → \`DiscreteEventPriority\` → \`SyncLane\`; continuous (pointermove, scroll, wheel) → \`InputContinuousLane\`; everything else → \`DefaultLane\`. \`requestUpdateLane(fiber)\` returns a transition lane if called inside \`startTransition\`, otherwise the current event priority.

### Ensuring the root is scheduled

\`scheduleUpdateOnFiber\` marks \`root.pendingLanes\` and calls \`ensureRootIsScheduled\`. React processes all roots in a microtask: sync lanes are rendered right there (\`performSyncWorkOnRoot\`); other lanes get a Scheduler callback with a priority derived from the lane. If a callback for the same priority already exists, it is reused, which is part of why updates batch.

### Interruption and entanglement

When a render for lanes L is in progress and an update with a higher-priority lane arrives, the next \`shouldYield\` check returns control, \`getNextLanes\` picks the new lane, and React calls \`prepareFreshStack\`, discarding the work-in-progress tree. Some lanes are **entangled**: for example, updates to the same \`useDeferredValue\` or the same transition must render together so the UI never shows an inconsistent combination.

### Rebasing updates

Hook update queues keep low-priority updates that were skipped. When rendering only high-priority lanes, React computes state from the updates it includes, but keeps the skipped ones (and every update after them) in the queue so that the final state equals what you would get by applying *all* updates in order. This is why updater functions may run more than once.

> [!WARNING]
> Concurrent features only work on roots created with \`createRoot\`/\`hydrateRoot\`. React 19 removed the legacy \`ReactDOM.render\` API, so every React 19 root is concurrent-capable, but updates are still synchronous unless they are transitions or deferred values.`,

  mistakes: [
    {
      title: "Wrapping a controlled input's own state in a transition",
      explanation: "Transition updates can lag and be interrupted. The input's `value` would fall behind the user's typing. Keep the input state urgent and transition only the expensive derived state.",
      wrong: { language: "tsx", code: `onChange={(e) => startTransition(() => setText(e.target.value))}` },
      right: { language: "tsx", code: `onChange={(e) => {\n  setText(e.target.value);\n  startTransition(() => setQuery(e.target.value));\n}}` },
    },
    {
      title: "Using useDeferredValue without memoising the slow child",
      explanation: "The point is that the urgent render with the *old* deferred value is cheap. If the slow child is not memoised, it re-renders during the urgent pass anyway and nothing is gained.",
      wrong: { language: "tsx", code: `function SlowList({ q }: { q: string }) { /* expensive */ }` },
      right: { language: "tsx", code: `const SlowList = memo(function SlowList({ q }: { q: string }) { /* expensive */ });` },
    },
    {
      title: "Expecting transitions to make slow code fast",
      explanation: "Transitions keep the UI responsive while slow work happens; total CPU time is unchanged (or slightly higher because of restarts). Profile and fix genuinely expensive renders, virtualise long lists, or move computation off the main thread.",
    },
    {
      title: "Forgetting startTransition after await in an Action",
      explanation: "In React 19 async transitions, state updates that happen after an `await` are not automatically marked as transitions. Wrap them in `startTransition` again.",
      wrong: { language: "tsx", code: `startTransition(async () => {\n  const data = await load();\n  setData(data); // urgent update, may show fallbacks\n});` },
      right: { language: "tsx", code: `startTransition(async () => {\n  const data = await load();\n  startTransition(() => setData(data));\n});` },
    },
  ],

  bestPractices: [
    "Split state into urgent (what the user directly manipulates) and derived/expensive (what may lag), and mark only the latter as a transition.",
    "Show `isPending` feedback subtly (opacity, small spinner) instead of replacing content.",
    "Prefer transitions and `useDeferredValue` over debouncing for render-cost problems; keep debouncing for network-rate problems.",
    "Pair `useDeferredValue` with memoised children; check with the Profiler that the urgent pass is actually cheap.",
    "Use transitions for navigations so already-visible content is not replaced by Suspense fallbacks.",
  ],

  interview: [
    {
      question: "What is concurrent rendering in React?",
      answer: "The ability for React to prepare a render without blocking: work is split into units, may be paused to let the browser handle input, may be abandoned and restarted when a more urgent update arrives, and multiple priority levels coexist. It is cooperative scheduling on a single thread, enabled by Fiber and opted into per update via transitions and deferred values on `createRoot` roots.",
      level: "intermediate",
    },
    {
      question: "What are lanes?",
      answer: "Lanes are React's internal priority model: each priority is one bit in a 31-bit bitmask. Updates are assigned a lane based on their source (discrete event, continuous event, default, transition, retry, idle). The root tracks pending lanes and renders the highest-priority set first. Bitmasks let React batch, entangle and check sets of priorities with cheap bitwise operations, which a single expiration-time number could not express.",
      level: "advanced",
    },
    {
      question: "useTransition vs useDeferredValue: when do you use each?",
      answer: "`useTransition` when you own the state update: wrap the setter in `startTransition` and get `isPending`. `useDeferredValue` when you only receive a value (props, or state you cannot wrap) and want a lagging copy for an expensive subtree. Both schedule transition-priority renders; neither speeds up the slow component itself.",
      level: "intermediate",
    },
    {
      question: "How does React avoid starving low-priority updates?",
      answer: "Every pending lane gets an expiration time when it is first scheduled. If it is still pending after that time, React marks it as expired and renders it synchronously, so continuous high-priority updates cannot postpone it indefinitely. The Scheduler's queue uses the same idea: tasks are ordered by start time + priority timeout.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "highest-lane",
      title: "Pick the next lane",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `getHighestPriorityLane(lanes)` that returns the most urgent lane in a bitmask, where lower bits are more urgent (return `0` when no lane is pending), and `removeLane(lanes, lane)` that returns the bitmask without `lane`.",
      requirements: ["Use bitwise operations", "Return 0 for an empty bitmask", "removeLane must not affect other bits"],
      input: "getHighestPriorityLane(0b1010000)",
      expectedOutput: "16",
      starter: `function getHighestPriorityLane(lanes) {
  return lanes;
}
function removeLane(lanes, lane) {
  return lanes;
}
`,
      hints: ["The lowest set bit of `x` is `x & -x` in two's complement.", "To clear a bit, AND with its complement: `lanes & ~lane`."],
      tests: [
        { description: "highest of 0b1010000 is 0b0010000", call: "getHighestPriorityLane(0b1010000)", expected: 16 },
        { description: "single lane", call: "getHighestPriorityLane(0b1000)", expected: 8 },
        { description: "empty bitmask", call: "getHighestPriorityLane(0)", expected: 0 },
        { description: "remove a lane", call: "removeLane(0b1010001, 0b1)", expected: 80 },
        { description: "removing an absent lane is a no-op", call: "removeLane(0b100, 0b10)", expected: 4, hidden: true },
      ],
      solution: `function getHighestPriorityLane(lanes) {
  return lanes & -lanes;
}
function removeLane(lanes, lane) {
  return lanes & ~lane;
}`,
      explanation: "`-x` in two's complement is `~x + 1`, which flips every bit above the lowest set bit, so `x & -x` keeps only that bit. React's `getHighestPriorityLane` is literally this expression.",
    },
    {
      kind: "code",
      id: "render-passes",
      title: "Simulate prioritised render passes",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`renderPasses(updates)\` where each update is \`{ label, lane }\` (lane is a single-bit number; smaller is more urgent). Simulate React's root scheduling: while updates are pending, pick the **highest-priority lane** among them, perform one render pass containing the labels of **all** pending updates in that lane (in arrival order), and remove them. Return an array of passes (arrays of labels).`,
      requirements: ["Batch every update in the chosen lane into one pass", "Process lanes from most to least urgent", "Keep arrival order within a pass", "Return [] for no updates"],
      input: "renderPasses([{ label: 'filter', lane: 64 }, { label: 'key a', lane: 1 }, { label: 'fetched', lane: 16 }, { label: 'key b', lane: 1 }])",
      expectedOutput: "[[\"key a\", \"key b\"], [\"fetched\"], [\"filter\"]]",
      starter: `function renderPasses(updates) {
  // Each update renders on its own, in arrival order (no priorities, no batching).
  return updates.map((u) => [u.label]);
}
`,
      hints: [
        "Combine all lanes with `|` to get the pending bitmask, then isolate the lowest bit with `pending & -pending`.",
        "Filter the remaining updates into those with that lane (the pass) and the rest.",
        "Loop until no updates remain.",
      ],
      tests: [
        {
          description: "sync before default before transition",
          call: "renderPasses([{ label: 'filter', lane: 64 }, { label: 'key a', lane: 1 }, { label: 'fetched', lane: 16 }, { label: 'key b', lane: 1 }])",
          expected: [["key a", "key b"], ["fetched"], ["filter"]],
        },
        { description: "one lane batches everything", call: "renderPasses([{ label: 'a', lane: 16 }, { label: 'b', lane: 16 }])", expected: [["a", "b"]] },
        { description: "no updates", call: "renderPasses([])", expected: [] },
        {
          description: "continuous input between sync and default",
          call: "renderPasses([{ label: 'timer', lane: 16 }, { label: 'scroll', lane: 4 }, { label: 'click', lane: 1 }, { label: 'scroll 2', lane: 4 }])",
          expected: [["click"], ["scroll", "scroll 2"], ["timer"]],
          hidden: true,
        },
      ],
      solution: `function renderPasses(updates) {
  const passes = [];
  let pending = updates.slice();
  while (pending.length > 0) {
    const lanes = pending.reduce((mask, u) => mask | u.lane, 0);
    const next = lanes & -lanes;                 // most urgent lane
    passes.push(pending.filter((u) => u.lane === next).map((u) => u.label));
    pending = pending.filter((u) => u.lane !== next);
  }
  return passes;
}`,
      explanation: "This is the core of `getNextLanes`: merge pending lanes, take the most urgent, and render every update in it together (batching by lane). Lower-priority updates wait for later passes. Real React adds expiration (to prevent starvation), entanglement and interruption on top of the same idea.",
    },
  ],

  quiz: [
    {
      id: "q-click-lane",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A `setState` call inside a `click` handler (not in a transition) is assigned which priority?",
      options: ["TransitionLane", "DefaultLane", "SyncLane (discrete event priority)", "IdleLane"],
      answer: 2,
      explanation: "Discrete events such as click, keydown and input map to discrete event priority, which uses `SyncLane` and is rendered without time slicing.",
    },
    {
      id: "q-transition-input",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After this change, typing in the box feels laggy and sometimes skips characters. What is wrong?",
      code: { language: "tsx", code: `<input value={text} onChange={(e) => startTransition(() => setText(e.target.value))} />` },
      options: ["startTransition must be imported from react-dom", "The input's own value is updated as a transition, so it can lag or be interrupted", "Controlled inputs cannot use transitions at all", "The setter must be called twice"],
      answer: 1,
      explanation: "The input value must be urgent. Keep `setText` outside the transition and transition only the expensive dependent state.",
    },
    {
      id: "q-time-slice",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Approximately how long does React's concurrent work loop run before checking whether to yield to the browser by default?",
      options: ["0.1 ms", "5 ms", "16.7 ms (one frame)", "100 ms"],
      answer: 1,
      explanation: "The Scheduler's default frame interval is about 5 ms, leaving plenty of each 16.7 ms frame for the browser to handle input and paint.",
    },
    {
      id: "q-deferred",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You use `const deferred = useDeferredValue(query)` and pass `deferred` to `<Results />`, but typing is still slow. Which could explain it? (Select all that apply)",
      options: ["`Results` is not memoised, so it re-renders with the old value during the urgent pass", "The root was created with `createRoot`", "A parent of the input also does expensive work on every keystroke", "`useDeferredValue` only works with class components"],
      answers: [0, 2],
      explanation: "The urgent render must be cheap: an unmemoised `Results` or other expensive components rendering on each keystroke defeat the purpose. `createRoot` is required for concurrent features, not a problem.",
    },
    {
      id: "q-bitmask",
      format: "text",
      category: "output",
      difficulty: "hard",
      prompt: "What does `0b10100 & -0b10100` evaluate to (as a decimal number)?",
      accepted: ["4"],
      explanation: "`x & -x` isolates the lowest set bit. `0b10100` is 20; its lowest set bit is `0b100`, which is 4.",
    },
  ],

  recap: [
    "Since React 18, `createRoot` roots can render concurrently: interruptible, prioritised, cooperative on one thread.",
    "Lanes are priority bits; discrete events → Sync, continuous → InputContinuous, others → Default, `startTransition` → Transition.",
    "The Scheduler runs render work in ~5 ms slices via MessageChannel tasks and yields between them.",
    "Urgent updates interrupt transitions; the transition restarts with fresh state.",
    "`useTransition`/`startTransition` mark updates you own; `useDeferredValue` lags a value you receive.",
    "Expiration times prevent starvation; concurrency does not reduce total work.",
  ],

  flashcards: [
    { id: "fc-lane", kind: "definition", front: "What is a lane?", back: "A bit in a 31-bit mask representing an update priority. Lower bit = more urgent; `lanes & -lanes` gives the most urgent." },
    { id: "fc-transition", kind: "concept", front: "What does `startTransition` do?", back: "Marks updates as non-urgent: interruptible, rendered in a transition lane, and keeps visible content instead of showing Suspense fallbacks." },
    { id: "fc-deferred", kind: "syntax", front: "How do you get a lagging copy of a prop for an expensive child?", back: "`const deferred = useDeferredValue(value)` and pass `deferred` to a memoised child." },
    { id: "fc-scheduler", kind: "interview", front: "Why does the Scheduler use MessageChannel?", back: "It posts a macrotask without `setTimeout`'s ≥4 ms clamping and fires more reliably than `requestIdleCallback`." },
    { id: "fc-input-transition", kind: "mistake", front: "Why not wrap an input's `setText` in startTransition?", back: "The input value would lag or be interrupted. Keep it urgent; transition the expensive derived state." },
  ],

  references: [
    { label: "react.dev: useTransition", url: "https://react.dev/reference/react/useTransition" },
    { label: "react.dev: useDeferredValue", url: "https://react.dev/reference/react/useDeferredValue" },
    { label: "react.dev: startTransition", url: "https://react.dev/reference/react/startTransition" },
    { label: "React repository: scheduler package", url: "https://github.com/facebook/react/tree/main/packages/scheduler" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Batching (curriculum item 26)                                       */
/* -------------------------------------------------------------------------- */

const batching: Lesson = {
  slug: "batching",
  title: "Batching: How React Groups State Updates",
  level: "advanced",
  minutes: 30,
  summary: "Understand automatic batching in React 18+, how it differs from the event-handler-only batching of earlier versions, how the update queue computes state, and when to opt out with flushSync.",
  objectives: [
    "Explain what batching is and why React does it",
    "Contrast pre-18 batching with automatic batching since React 18",
    "Predict state after several setter calls with values and updater functions",
    "Use flushSync appropriately and know its cost",
  ],
  keyConcepts: ["Batching", "Automatic batching (React 18+)", "Legacy batching (≤ 17)", "Update queue", "Updater function", "Snapshot semantics", "flushSync"],

  what: `**Batching** means React groups several state updates into **one re-render**. If an event handler calls \`setName\`, \`setAge\` and \`setSaving\`, React renders once with all three changes rather than three times.

Since **React 18** batching is **automatic**: updates are batched no matter where they happen (event handlers, promises, \`setTimeout\`, native listeners). Before React 18, only updates inside React event handlers were batched; updates in timeouts or promise callbacks each caused a separate synchronous render.

Batching works together with React's **snapshot** model: inside a handler, the state variable keeps the value from the render that created the handler. The setters only *queue* updates, which is why \`setCount(count + 1)\` three times increments once.`,

  why: `Without batching, each setter would trigger a full render and commit:

- wasted work: three renders where one would do, which matters on large trees;
- **inconsistent intermediate UI**: a render where \`isLoading\` is false but \`data\` is still \`null\` could flash an empty state or crash a component that assumes both are set together;
- extra effects running against half-updated state.

Understanding the queue also explains a very common bug, "my counter only increased by one", and its fix (updater functions), and explains the rare cases where you need the DOM updated *immediately* (\`flushSync\`).`,

  how: `1. Calling a setter creates an **update** (\`{ action, lane }\`) and appends it to that hook's **update queue**. The current render's state variable is not changed.
2. React marks the fiber and root as having pending work and **schedules** a render if one is not already scheduled. Further setters in the same tick join the same scheduled render.
3. Since React 18, scheduling happens once per root through a **microtask** (for sync-priority updates) or a Scheduler task, so every update made in the same synchronous run of code, whatever its origin, is rendered together.
4. During the render, \`useState\` processes the queue **in order**, starting from the current state: a plain value **replaces** the state; an **updater function** receives the result of the previous step.
5. If the final state is identical (\`Object.is\`) for every hook and nothing else changed, React can bail out without re-rendering children.

\`flushSync(fn)\` runs \`fn\` and then synchronously renders and commits any pending updates before returning, so the DOM is up to date on the next line.`,

  subtopics: [
    {
      title: "Before React 18: batching only inside React event handlers",
      body: `React 17 and earlier (and the legacy \`ReactDOM.render\` root in React 18, which React 19 removed) wrapped React event handlers in a \`batchedUpdates\` call that set an "is batching" flag. Updates inside that window were queued and flushed once at the end. Updates anywhere else, such as \`setTimeout\`, promise \`.then\`, \`fetch\` callbacks or \`addEventListener\` handlers, ran **synchronously**: each setter immediately re-rendered.

People worked around this with \`ReactDOM.unstable_batchedUpdates(() => { ... })\`. In React 18+ that API still exists but is unnecessary.`,
      code: {
        language: "tsx",
        code: `// React 17: two renders. React 18+: one render.
fetch("/api/user").then((res) => res.json()).then((user) => {
  setUser(user);
  setLoading(false);
});`,
      },
    },
    {
      title: "Automatic batching since React 18",
      body: `With \`createRoot\`, all updates are scheduled through the root and flushed together, so there is no "outside a handler" case any more. Batching is per **task**: updates queued in the same synchronous block (or before React's scheduled flush runs) are rendered together. Updates separated by an \`await\` belong to different ticks and can produce separate renders.

Discrete events (click, keydown) are still flushed **before** the next discrete event, so two quick clicks never get merged into one render with an outdated handler.`,
    },
    {
      title: "Values vs updater functions",
      body: `A setter accepts either a **value** or an **updater function**:

- \`setCount(count + 1)\` means "replace with (this render's count) + 1". Three calls all compute \`0 + 1\`.
- \`setCount(c => c + 1)\` means "take whatever the state is at this point in the queue and add one". Three calls give 3.

The queue is processed in order, so you can mix them: \`[5, c => c + 1, 42]\` ends at 42, and \`[c => c + 1, 5]\` ends at 5. Updater functions must be **pure**: in Strict Mode React calls them twice, and with concurrent rebasing they may be re-run.`,
      code: {
        language: "tsx",
        code: `function handleClick() {
  setCount(count + 1);       // queue: replace with 1
  setCount((c) => c + 1);    // queue: 1 -> 2
  setCount((c) => c * 10);   // queue: 2 -> 20
}                            // one render, count === 20`,
      },
    },
    {
      title: "Opting out with flushSync",
      body: `\`flushSync\` from \`react-dom\` forces React to flush pending work and update the DOM synchronously inside the callback. Use it when an imperative browser API needs the DOM to already reflect new state, for example scrolling to a just-added item, or a \`beforeprint\` handler.

It is a performance escape hatch: it defeats batching and concurrent scheduling, can force pending \`useEffect\`s to run early, and should be rare. Never call it during render.`,
      code: {
        language: "tsx",
        code: `import { flushSync } from "react-dom";

function addMessage(text: string) {
  flushSync(() => {
    setMessages((m) => [...m, { id: crypto.randomUUID(), text }]);
  });
  listRef.current!.lastElementChild!.scrollIntoView(); // DOM already updated
}`,
      },
    },
  ],

  syntax: {
    body: "Batching needs no syntax; these are the forms you will use around it.",
    code: {
      language: "tsx",
      code: `setValue(next);                    // replace (uses this render's snapshot)
setValue((prev) => compute(prev));  // update from the queued value

dispatch({ type: "added", item });  // useReducer actions batch the same way

import { flushSync } from "react-dom";
flushSync(() => setValue(next));    // render + commit before returning`,
    },
  },

  examples: [
    {
      id: "queue-values-vs-updaters",
      title: "How the update queue computes state",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// What useState does with the queued updates during the next render
function processQueue(baseState, queue) {
  let state = baseState;
  for (const update of queue) {
    state = typeof update === "function" ? update(state) : update;
  }
  return state;
}

const count = 0; // the snapshot visible to the event handler

console.log(processQueue(count, [count + 1, count + 1, count + 1]));
console.log(processQueue(count, [(c) => c + 1, (c) => c + 1, (c) => c + 1]));
console.log(processQueue(count, [5, (c) => c + 1, 42]));
console.log(processQueue(count, [count + 5, (c) => c * 2]));`,
      expectedOutput: `1
3
42
10`,
      explanation: "Values replace the state; updater functions transform the result of the previous step. `count + 1` is evaluated in the handler using the snapshot (0), so three of them all queue the value 1. This is precisely the algorithm react.dev describes for queued state updates.",
    },
    {
      id: "legacy-vs-automatic",
      title: "Legacy batching vs automatic batching",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createRoot(mode) {
  let state = { count: 0, flag: false };
  let queue = [];
  let renders = 0;
  let scheduled = false;
  let insideReactEvent = false;

  function flush() {
    scheduled = false;
    if (queue.length === 0) return;
    for (const patch of queue) state = { ...state, ...patch };
    queue = [];
    renders++;
    console.log("  render #" + renders, JSON.stringify(state));
  }
  function setState(patch) {
    queue.push(patch);
    if (mode === "legacy") {
      if (!insideReactEvent) flush();          // React <= 17 outside handlers
    } else if (!scheduled) {
      scheduled = true;
      queueMicrotask(flush);                   // React 18+: one flush per tick
    }
  }
  function dispatchReactEvent(handler) {
    insideReactEvent = true;
    try { handler(); } finally { insideReactEvent = false; }
    if (mode === "legacy") flush();
  }
  return { setState, dispatchReactEvent };
}

console.log("Legacy root, click handler:");
const legacy = createRoot("legacy");
legacy.dispatchReactEvent(() => { legacy.setState({ count: 1 }); legacy.setState({ flag: true }); });

console.log("Legacy root, setTimeout:");
await new Promise((done) => setTimeout(() => {
  legacy.setState({ count: 2 });
  legacy.setState({ flag: false });
  done();
}, 0));

console.log("createRoot, setTimeout:");
const modern = createRoot("automatic");
await new Promise((done) => setTimeout(() => {
  modern.setState({ count: 1 });
  modern.setState({ flag: true });
  done();
}, 0));`,
      expectedOutput: `Legacy root, click handler:
  render #1 {"count":1,"flag":true}
Legacy root, setTimeout:
  render #2 {"count":2,"flag":true}
  render #3 {"count":2,"flag":false}
createRoot, setTimeout:
  render #1 {"count":1,"flag":true}`,
      explanation: "In the legacy model the 'batching' flag is only set while React runs its own event handler, so inside `setTimeout` each setter renders immediately: render #2 shows an intermediate state where `count` is already 2 but `flag` is still `true`, a combination your code never intended to display. In React 18+ every setter just queues and schedules a single flush for the tick, so the timeout produces one render with both changes.",
    },
    {
      id: "flush-sync",
      title: "flushSync commits pending updates immediately",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let state = { items: 1 };
let dom = { items: 1 };      // what is committed to the screen
let queue = [];
let scheduled = false;

function commit() {
  scheduled = false;
  if (queue.length === 0) return;
  for (const update of queue) state = { ...state, ...update(state) };
  queue = [];
  dom = { ...state };
  console.log("commit -> items:", dom.items);
}
function setState(update) {
  queue.push(update);
  if (!scheduled) { scheduled = true; queueMicrotask(commit); }
}
function flushSync(fn) {
  fn();
  commit();                  // flush everything pending, synchronously
}

setState((s) => ({ items: s.items + 1 }));
console.log("after batched update, DOM has", dom.items);

flushSync(() => setState((s) => ({ items: s.items + 1 })));
console.log("after flushSync, DOM has", dom.items);

await Promise.resolve();     // the scheduled microtask finds nothing to do
console.log("end, DOM has", dom.items);`,
      expectedOutput: `after batched update, DOM has 1
commit -> items: 3
after flushSync, DOM has 3
end, DOM has 3`,
      explanation: "A normal setter only queues; the DOM is unchanged on the next line. `flushSync` renders and commits synchronously, and it flushes *all* pending updates, including the one queued before it. Code after `flushSync` can therefore measure or scroll the updated DOM.",
    },
    {
      id: "consistent-loading-state",
      title: "Real-world: no inconsistent intermediate render",
      level: "real-world",
      language: "tsx",
      code: `function UserPanel({ id }: { id: string }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let ignore = false;
    setStatus("loading");
    fetchUser(id)
      .then((u) => {
        if (ignore) return;
        // React 18+: one render with both values.
        // React 17: two renders; the first had status "ready" and user null.
        setUser(u);
        setStatus("ready");
      })
      .catch(() => !ignore && setStatus("error"));
    return () => { ignore = true; };
  }, [id]);

  if (status === "loading") return <Spinner />;
  if (status === "error") return <ErrorMessage />;
  return <Profile user={user!} />;
}`,
      explanation: "In React 17, if the calls were in the other order (`setStatus('ready')` first), the component would render with `status === 'ready'` and `user === null` and crash on `user!`. Automatic batching removes that intermediate state. Even so, related values that always change together are better kept in one state object or a reducer, so correctness does not depend on batching.",
    },
  ],

  visualization: {
    id: "react-state-updates",
    caption: "Click the buttons that call a setter several times with values and with updater functions. Watch updates enter the queue, see the handler keep reading the old snapshot, and see React process the queue in one render.",
  },

  internals: `### The hook update queue

Each \`useState\`/\`useReducer\` hook has a \`queue\` object. \`dispatchSetState\` creates \`{ lane, action, hasEagerState, eagerState, next }\` and appends it to a **circular singly linked list** (\`queue.pending\` points at the last update, whose \`next\` is the first), so appending is O(1).

**Eager state.** If the fiber currently has no pending updates, React computes the new state right away with the last rendered reducer. If it is \`Object.is\` equal to the current state, React may skip scheduling a render entirely.

### One flush per root

Every update calls \`scheduleUpdateOnFiber\` → \`ensureRootIsScheduled\`. Since React 18 this schedules a single microtask that processes all roots (\`processRootScheduleInMicrotask\`); repeated calls in the same tick find the root already scheduled. That is the entire mechanism behind *automatic* batching: it no longer depends on an "inside an event handler" flag.

### Processing during render

\`updateReducer\` walks the queue, applying updates whose lane is included in the current render lanes and skipping (but keeping) others. The result becomes \`memoizedState\`. Because the reducer is called during render, \`useReducer\` reducers and updater functions must be pure.

### Legacy mechanism (≤ 17)

\`batchedUpdates(fn)\` set \`executionContext |= BatchedContext\` while calling \`fn\`; \`scheduleUpdateOnFiber\` flushed synchronously when the context was empty. Only React's synthetic event system wrapped handlers in \`batchedUpdates\`, so code running later (timeouts, promises) saw an empty context.

> [!NOTE]
> Class components' \`this.setState\` uses the same queue and the same batching rules; its object form shallow-merges, while the function form receives \`(prevState, props)\`.`,

  mistakes: [
    {
      title: "Calling the setter with a value several times and expecting accumulation",
      explanation: "The state variable is a snapshot for this render. Repeated `setX(x + 1)` all compute from the same `x`. Use the updater form when the next state depends on the previous one.",
      wrong: { language: "tsx", code: `function addThree() {\n  setScore(score + 1);\n  setScore(score + 1);\n  setScore(score + 1); // score increases by 1\n}` },
      right: { language: "tsx", code: `function addThree() {\n  setScore((s) => s + 1);\n  setScore((s) => s + 1);\n  setScore((s) => s + 1); // score increases by 3\n}` },
    },
    {
      title: "Reading state right after setting it",
      explanation: "Setters do not change the local variable, and the DOM is not updated until React renders. Compute the next value in a variable and use it directly.",
      wrong: { language: "tsx", code: `setQuery(e.target.value);\nsearch(query); // old query` },
      right: { language: "tsx", code: `const next = e.target.value;\nsetQuery(next);\nsearch(next);` },
    },
    {
      title: "Sprinkling flushSync to 'fix' timing bugs",
      explanation: "`flushSync` forces a synchronous render and commit, defeating batching and concurrency and sometimes flushing effects early. Usually the real fix is computing values directly, using an effect, or using a ref callback. Reserve it for imperative DOM integration.",
    },
    {
      title: "Impure updater functions",
      explanation: "Updater functions can run twice in Strict Mode and may be re-run when React rebases updates. Side effects inside them (API calls, mutating arrays) happen more than once.",
      wrong: { language: "tsx", code: `setItems((items) => {\n  items.push(newItem);      // mutation\n  analytics.track("added"); // side effect\n  return items;\n});` },
      right: { language: "tsx", code: `setItems((items) => [...items, newItem]);\nanalytics.track("added");` },
    },
  ],

  bestPractices: [
    "Use updater functions whenever the next state depends on the previous state, especially in async callbacks and repeated calls.",
    "Group values that always change together into one state object or a `useReducer`, so consistency never relies on batching.",
    "Treat state as a per-render snapshot; derive the next value in a local variable when you need it immediately.",
    "Keep updater functions and reducers pure and non-mutating.",
    "Use `flushSync` only for imperative DOM needs (scroll, focus, print, measuring right after an update), never as a general timing fix.",
  ],

  interview: [
    {
      question: "What is automatic batching in React 18?",
      answer: "React 18 batches all state updates scheduled in the same tick into one render, regardless of where they happen: event handlers, timeouts, promises or native listeners. Previously only updates inside React event handlers were batched; others rendered synchronously one by one. It is enabled by `createRoot`, which schedules one flush per root via a microtask instead of relying on an 'inside a handler' flag.",
      level: "intermediate",
    },
    {
      question: "Why does calling setCount(count + 1) three times only add one?",
      answer: "`count` is a constant snapshot from the current render. Each call queues 'replace with 0 + 1'. During the next render React processes the queue: 1, 1, 1. Using `setCount(c => c + 1)` queues functions that receive the result of the previous update, giving 3.",
      level: "beginner",
    },
    {
      question: "When would you use flushSync, and what does it cost?",
      answer: "When imperative code needs the DOM updated before continuing: scrolling to or focusing a newly rendered element, preparing content in `beforeprint`, or integrating with third-party code that reads the DOM synchronously. It forces a synchronous render and commit, bypassing batching and transitions, may flush pending effects, and can hurt performance if used often.",
      level: "advanced",
    },
    {
      question: "Are updates separated by an await batched together?",
      answer: "Not necessarily. Batching groups updates queued before React's scheduled flush runs. After an `await`, the earlier microtask flush has usually already rendered the first group, so later updates start a new batch. If you need them together, compute both values and set them after the await, or use a single reducer action.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "process-queue",
      title: "Process a state update queue",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `processQueue(baseState, queue)` that returns the final state after applying each queued update in order. A function update receives the current state and returns the next one; any other value replaces the state.",
      requirements: ["Apply updates in order", "Call function updates with the running state", "Treat non-functions as replacement values"],
      input: "processQueue(0, [5, (c) => c * 2, (c) => c + 1])",
      expectedOutput: "11",
      starter: `function processQueue(baseState, queue) {
  return baseState;
}
`,
      hints: ["Start with `let state = baseState` and loop over the queue.", "Use `typeof update === \"function\"` to tell the two kinds apart."],
      tests: [
        { description: "three updaters", call: "processQueue(0, [(c) => c + 1, (c) => c + 1, (c) => c + 1])", expected: 3 },
        { description: "three equal values", call: "processQueue(0, [1, 1, 1])", expected: 1 },
        { description: "mixed", call: "processQueue(0, [5, (c) => c * 2, (c) => c + 1])", expected: 11 },
        { description: "value after updater wins", call: "processQueue(2, [(c) => c + 1, 42])", expected: 42 },
        { description: "objects", call: "processQueue({ n: 1 }, [(s) => ({ ...s, n: s.n + 1 }), (s) => ({ ...s, ok: true })])", expected: { n: 2, ok: true }, hidden: true },
      ],
      solution: `function processQueue(baseState, queue) {
  let state = baseState;
  for (const update of queue) {
    state = typeof update === "function" ? update(state) : update;
  }
  return state;
}`,
      explanation: "This is what `useState` does during render: it starts from the last committed state and folds the queued updates over it in order. It also shows why you cannot store a *function* in state by passing it directly; React would call it as an updater (use `setFn(() => fn)`).",
    },
    {
      kind: "code",
      id: "batcher",
      title: "Build an automatic batcher",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`createBatcher(initialState)\` returning an object with:

- \`setState(update)\`: queue a value or updater function. Do **not** change state synchronously. Schedule **one** flush per tick with \`queueMicrotask\`.
- \`getState()\`: the committed state.
- \`renderCount()\`: how many renders have happened.
- \`flushSync(fn)\`: call \`fn\`, then immediately flush everything pending.

A flush applies the queued updates in order. If the result is \`Object.is\` equal to the current state, it does **not** count as a render; otherwise it commits the new state and increments the render count.`,
      requirements: ["Updates are applied lazily in a microtask", "Multiple setState calls in one tick cause at most one render", "No render when the state does not change", "flushSync flushes synchronously, and the later microtask does nothing"],
      input: "three updaters in one tick, then await",
      expectedOutput: "[3, 1]",
      starter: `function createBatcher(initialState) {
  let state = initialState;
  let renders = 0;
  return {
    setState(update) {
      // Applies immediately and renders every time: no batching yet.
      state = typeof update === "function" ? update(state) : update;
      renders++;
    },
    getState: () => state,
    renderCount: () => renders,
    flushSync(fn) { fn(); },
  };
}
`,
      hints: [
        "Keep `let queue = []` and a `scheduled` flag. In `setState`, push and, if not scheduled, `queueMicrotask(flush)`.",
        "`flush` resets `scheduled`, returns early on an empty queue, folds the queue over `state`, clears it, then compares with `Object.is`.",
        "`flushSync(fn)` is just `fn(); flush();`. Because flush empties the queue, the already-scheduled microtask finds nothing to do.",
      ],
      tests: [
        {
          description: "three updaters in one tick render once",
          call: "(async () => { const b = createBatcher(0); b.setState((c) => c + 1); b.setState((c) => c + 1); b.setState((c) => c + 1); await Promise.resolve(); return [b.getState(), b.renderCount()]; })()",
          expected: [3, 1],
        },
        {
          description: "state is not updated synchronously",
          call: "(() => { const b = createBatcher(0); b.setState(5); return b.getState(); })()",
          expected: 0,
        },
        {
          description: "separate ticks render separately",
          call: "(async () => { const b = createBatcher(0); b.setState(1); await Promise.resolve(); b.setState((c) => c + 1); await Promise.resolve(); return [b.getState(), b.renderCount()]; })()",
          expected: [2, 2],
        },
        {
          description: "no render when value is unchanged",
          call: "(async () => { const b = createBatcher(7); b.setState(7); b.setState((c) => c); await Promise.resolve(); return b.renderCount(); })()",
          expected: 0,
        },
        {
          description: "flushSync commits immediately",
          call: "(async () => { const b = createBatcher(0); b.setState(1); b.flushSync(() => b.setState((c) => c + 10)); const during = [b.getState(), b.renderCount()]; await Promise.resolve(); return [...during, b.renderCount()]; })()",
          expected: [11, 1, 1],
          hidden: true,
        },
      ],
      solution: `function createBatcher(initialState) {
  let state = initialState;
  let renders = 0;
  let queue = [];
  let scheduled = false;

  function flush() {
    scheduled = false;
    if (queue.length === 0) return;
    let next = state;
    for (const update of queue) {
      next = typeof update === "function" ? update(next) : update;
    }
    queue = [];
    if (Object.is(next, state)) return; // bail out: nothing changed
    state = next;
    renders++;
  }

  return {
    setState(update) {
      queue.push(update);
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(flush);
      }
    },
    getState: () => state,
    renderCount: () => renders,
    flushSync(fn) {
      fn();
      flush();
    },
  };
}`,
      explanation: "This is automatic batching in miniature: setters only enqueue, and the first one in a tick schedules a single microtask flush, so everything queued before it runs is rendered together. The `Object.is` check mirrors React's bailout when state does not change. `flushSync` drains the queue synchronously; the microtask that was already scheduled later sees an empty queue, just as React's scheduled callback finds no remaining work.",
    },
  ],

  quiz: [
    {
      id: "q-count-three",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`count` is 0. After this click handler, what does the next render show?",
      code: { language: "tsx", code: `function onClick() {\n  setCount(count + 1);\n  setCount(count + 1);\n  setCount((c) => c + 1);\n}` },
      options: ["1", "2", "3", "0"],
      answer: 1,
      explanation: "The queue is [replace with 1, replace with 1, add one]: 0 → 1 → 1 → 2.",
    },
    {
      id: "q-react17-timeout",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In React 17, how many renders do two setters inside a `setTimeout` callback cause?",
      options: ["One, they are batched", "Two, one per setter", "Zero until the next event", "It depends on Strict Mode"],
      answer: 1,
      explanation: "Before React 18 only updates inside React event handlers were batched. Each setter in a timeout rendered synchronously. React 18+ with `createRoot` renders once.",
    },
    {
      id: "q-flushsync-use",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After adding a chat message to state you call `list.lastElementChild.scrollIntoView()`, but it scrolls to the *previous* last message. Which fix is appropriate?",
      options: ["Call the setter twice", "Wrap the state update in `flushSync` before scrolling", "Use `startTransition` around the setter", "Move the scroll into the render body"],
      answer: 1,
      explanation: "The setter only queues; the DOM still has the old list. `flushSync` commits the update synchronously so the new element exists. (A `useEffect`/`useLayoutEffect` reacting to the message list is another valid approach.)",
    },
    {
      id: "q-batch-true-false",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Since React 18, state updates inside a promise `.then` callback are batched.",
      answer: true,
      explanation: "Automatic batching applies to updates from any source on `createRoot` roots, including promises, timeouts and native event listeners.",
    },
    {
      id: "q-impure-updater",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "In development with Strict Mode, each click adds the item twice to the server-side log. Why?",
      code: { language: "tsx", code: `setCart((items) => {\n  logToServer("add", item);\n  return [...items, item];\n});` },
      options: ["Automatic batching runs the handler twice", "Strict Mode calls updater functions twice to detect impurity, so the side effect runs twice", "setCart must be awaited", "The array spread is copied twice"],
      answer: 1,
      explanation: "Updater functions must be pure. Strict Mode double-invokes them in development (and React may re-run them when rebasing). Move `logToServer` into the event handler.",
    },
  ],

  recap: [
    "Batching groups multiple state updates into one render, avoiding wasted work and inconsistent intermediate UI.",
    "React ≤ 17 batched only inside React event handlers; React 18+ batches automatically everywhere on `createRoot` roots.",
    "Setters queue updates; values replace, updater functions transform the running state, processed in order.",
    "State is a snapshot per render; it does not change right after calling the setter.",
    "`flushSync` forces a synchronous render and commit: use sparingly for imperative DOM work.",
  ],

  flashcards: [
    { id: "fc-batching", kind: "definition", front: "What is batching?", back: "Grouping several state updates into a single re-render." },
    { id: "fc-auto", kind: "concept", front: "What changed about batching in React 18?", back: "Automatic batching: updates are batched in timeouts, promises and native handlers too, not only inside React event handlers." },
    { id: "fc-updater", kind: "syntax", front: "How do you increment state reliably several times in one handler?", back: "Use the updater form: `setCount(c => c + 1)`." },
    { id: "fc-flushsync", kind: "interview", front: "What does `flushSync` do?", back: "Runs the callback and synchronously renders and commits all pending updates before returning, so the DOM is current on the next line." },
    { id: "fc-snapshot", kind: "mistake", front: "Why does `console.log(count)` after `setCount(5)` print the old value?", back: "`count` is the current render's snapshot; the setter only queues an update for the next render." },
  ],

  references: [
    { label: "react.dev: Queueing a Series of State Updates", url: "https://react.dev/learn/queueing-a-series-of-state-updates" },
    { label: "react.dev: State as a Snapshot", url: "https://react.dev/learn/state-as-a-snapshot" },
    { label: "react.dev: flushSync", url: "https://react.dev/reference/react-dom/flushSync" },
    { label: "React 18 working group: Automatic batching", url: "https://github.com/reactwg/react-18/discussions/21" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const fiberSchedulingBatching: Module = {
  slug: "fiber-scheduling-batching",
  title: "Fiber, Scheduling and Batching",
  level: "advanced",
  introduction: `This module goes one level deeper than render and commit: into the engine that makes modern React possible. You will see how Fiber turns the component tree into a linked structure processed by an interruptible loop, how lanes and the Scheduler prioritise and time-slice work so typing never waits for a slow list, and how React batches state updates into single renders, including how that changed in React 18.`,
  objectives: [
    "Explain Fiber's data structure and work loop and why it replaced the stack reconciler",
    "Describe lanes, the Scheduler and time slicing",
    "Apply useTransition and useDeferredValue to keep interactions responsive",
    "Predict batching behaviour and the result of queued state updates in React 18+ and in legacy React",
  ],
  lessons: [fiberArchitecture, schedulingAndConcurrentRendering, batching],
  quiz: [
    {
      id: "m11-why-fiber",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which capability is the main reason React moved from the stack reconciler to Fiber?",
      options: ["Smaller bundle size", "Interruptible, prioritised rendering", "Server-side rendering", "Support for TypeScript"],
      answer: 1,
      explanation: "Fiber stores render progress in data rather than on the call stack, so rendering can be paused, resumed, prioritised and aborted.",
    },
    {
      id: "m11-priority",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "While a large transition render is in progress, the user presses a key in an input. What does React do?",
      options: ["Finishes the transition, then handles the key", "Interrupts the transition, renders and commits the keystroke update, then restarts the transition", "Drops the keystroke update", "Renders both in parallel threads"],
      answer: 1,
      explanation: "The keystroke update has a higher-priority lane. React yields, renders the urgent update, and restarts the interrupted transition with fresh state. Everything happens on one thread.",
    },
    {
      id: "m11-batch-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `createRoot`, how many renders does this cause?",
      code: { language: "tsx", code: `setTimeout(() => {\n  setA(1);\n  setB(2);\n  setC(3);\n}, 100);` },
      options: ["0", "1", "3", "It depends on the browser"],
      answer: 1,
      explanation: "React 18+ batches automatically, including inside timeouts, so the three updates produce one render.",
    },
    {
      id: "m11-commit-sync",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Time slicing applies to both the render phase and the commit phase.",
      answer: false,
      explanation: "Only rendering is sliced. Commit is synchronous so the user never sees partial DOM updates.",
    },
    {
      id: "m11-lanes-text",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "What is the name of React's bitmask-based update priority model?",
      accepted: ["lanes", "lane", "lane model"],
      explanation: "Lanes: each priority is a bit, letting React merge, test and select priorities with bitwise operations.",
    },
  ],
  assignment: {
    title: "Make a slow search feel instant",
    brief: "Build a product search over 20,000 generated items where each result row does artificial work (for example a 0.1 ms busy loop). Measure the input lag, then fix it with concurrent features and verify batching behaviour.",
    requirements: [
      "Implement the naive version and record input responsiveness with the React DevTools Profiler or the Performance panel",
      "Refactor with `useTransition` (urgent input state plus transitioned query) and show an `isPending` indicator",
      "Implement an alternative with `useDeferredValue` and a memoised results component, and compare",
      "Add a 'Load more' button that updates three pieces of state in a `fetch` callback and confirm with a render counter that it renders once",
    ],
    acceptanceCriteria: [
      "Typing never shows dropped or delayed characters in the concurrent versions",
      "Profiler shows the results render in a transition lane, split across multiple tasks",
      "The `useDeferredValue` version fails to help when the memo is removed, and you can explain why",
      "The fetch callback causes exactly one render",
    ],
    stretchGoals: ["Use `flushSync` to scroll to the first new result after 'Load more' and explain why it is needed"],
  },
  summary: [
    "Fiber turned rendering into a resumable loop over linked fibers with double-buffered trees.",
    "Lanes assign priorities; the Scheduler time-slices non-urgent work in ~5 ms chunks.",
    "Transitions and deferred values keep urgent interactions responsive while expensive UI catches up.",
    "React 18+ batches all updates automatically; queued updates are processed in order, and `flushSync` is the escape hatch.",
  ],
};

export default fiberSchedulingBatching;
