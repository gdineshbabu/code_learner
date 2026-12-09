import type { Lesson } from "@/types/content";

const behavioralPatterns: Lesson = {
  slug: "behavioral-patterns",
  title: "Behavioral Patterns and Pattern Anti-Patterns",
  level: "intermediate",
  minutes: 60,
  summary: "Strategy, observer/pub-sub, command with undo/redo, state machines, iterators and generators, and middleware chains in JavaScript, plus the anti-patterns of god objects and pattern overuse.",
  objectives: [
    "Swap algorithms at runtime with the strategy pattern",
    "Decouple producers from consumers with observer and publish/subscribe, and avoid listener leaks",
    "Implement undo/redo with the command pattern",
    "Replace tangled flags with an explicit state machine",
    "Use iterators, generators and middleware chains, and recognise where frameworks already use them",
    "Recognise god objects and pattern overuse and know how to back out of them",
  ],
  keyConcepts: ["Strategy", "Observer", "Publish/subscribe", "Command", "Undo/redo", "State machine", "Iterator protocol", "Generator", "Chain of responsibility", "Middleware", "God object", "Anti-pattern"],

  what: `**Behavioral patterns** describe how objects **collaborate and distribute responsibility** at runtime: who decides which algorithm runs, who gets told when something changes, how a request travels through several handlers, and how an object's behaviour changes with its state.

This lesson covers the behavioral patterns you will meet most in JavaScript codebases:

- **Strategy**: interchangeable algorithms behind one interface.
- **Observer / publish-subscribe**: notify many listeners about events without knowing who they are.
- **Command**: turn a request into an object so it can be queued, logged or undone.
- **State**: behaviour that depends on an explicit, finite set of states (a state machine).
- **Iterator**: a uniform way to walk a collection, built into the language via \`Symbol.iterator\` and generators.
- **Chain of responsibility / middleware**: pass a request along a pipeline of handlers.

It ends with **anti-patterns**: recurring "solutions" that cause more problems than they solve.`,

  why: `Behavioral patterns are how large programs stay flexible without becoming a maze of conditionals:

- A checkout that supports five shipping calculators should not contain a five-way \`if\` in every function (strategy).
- A cart update should refresh the badge, the totals and analytics without the cart importing all three (observer).
- An editor needs undo, a job system needs retries and audit logs (command).
- An order with flags \`isPaid\`, \`isShipped\`, \`isCancelled\` can end up in impossible combinations like paid, cancelled *and* shipped (state machine).

You already use these daily: DOM \`addEventListener\` and Node's \`EventEmitter\` are observers, Redux actions are commands, Express and Koa middleware are chains of responsibility, \`for...of\` uses the iterator protocol, and XState implements state machines. Knowing the patterns lets you design your own code with the same clarity.`,

  how: `All behavioral patterns rely on **indirection through a shared contract**:

1. **Strategy**: the context holds a reference to a function or object with a known signature (\`calculate(order)\`) and calls it; which one is chosen at runtime.
2. **Observer**: the subject keeps a **list of callbacks**; \`emit\` iterates the list. Subscribers register and unregister themselves.
3. **Command**: each action is an object with \`execute()\` (and \`undo()\`); an invoker keeps a **history stack**.
4. **State**: a **transition table** maps \`(state, event) → nextState\`; anything not in the table is rejected.
5. **Iterator**: an object with \`next()\` returning \`{ value, done }\`; generators produce one by pausing at each \`yield\`.
6. **Middleware**: an array of handlers \`(ctx, next)\`; a dispatcher calls handler *i*, whose \`next()\` calls handler *i + 1*.

In JavaScript, first-class functions mean many of these need no classes at all: a strategy is a function, an observer is a callback, a command can be a pair of closures.`,

  subtopics: [
    {
      title: "Strategy",
      body: `The **strategy** pattern defines a family of interchangeable algorithms, puts each behind the same interface, and lets the caller choose one at runtime. It is the main tool for the Open/Closed Principle from the SOLID lesson: adding a strategy does not touch the code that uses strategies.

In JavaScript a strategy is usually just a **function** passed as an argument or looked up in a map: \`array.sort(compareFn)\` is the strategy pattern built into the language. Use objects when a strategy needs several related methods (for example \`validate\` and \`calculate\`). Strategies should be stateless or receive all inputs as arguments, so they are trivially testable.`,
      code: {
        language: "javascript",
        code: `const pricing = {
  regular: (base) => base,
  student: (base) => base * 0.5,
  earlyBird: (base, { daysAhead }) => (daysAhead >= 30 ? base * 0.8 : base),
};

function ticketPrice(base, strategyName, context = {}) {
  return pricing[strategyName](base, context);
}`,
      },
    },
    {
      title: "Observer and publish/subscribe",
      body: `In the **observer** pattern a *subject* maintains a list of *observers* and notifies them when something happens. The subject knows only that observers are callable, not what they do, so new reactions can be added without editing the subject.

**Publish/subscribe** adds an intermediary (an event bus or message broker): publishers emit to a named topic and subscribers listen to topics; neither knows the other exists. Inside one process this is an event emitter; across services it is a broker such as Kafka, RabbitMQ or Redis pub/sub.

Built-in examples: \`EventTarget\` (DOM events, also available in workers and Node), Node's \`EventEmitter\`, RxJS observables, and React's \`useSyncExternalStore\` subscribing to stores. The classic bug is a **listener leak**: a component subscribes and never unsubscribes, so the subject keeps it alive and calls it forever. Always return an unsubscribe function (or use \`AbortSignal\` with \`addEventListener\`).`,
      code: {
        language: "javascript",
        code: `function createEmitter() {
  const listeners = new Map(); // event -> Set of callbacks
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event).delete(fn); // unsubscribe
    },
    emit(event, payload) {
      for (const fn of listeners.get(event) ?? []) fn(payload);
    },
  };
}`,
      },
    },
    {
      title: "Command and undo/redo",
      body: `The **command** pattern wraps a request in an object that carries everything needed to perform it later. Once actions are data, you can **queue** them (job systems), **log** them (audit trails, event sourcing), **retry** them, **send** them over the network, and **undo** them.

For undo/redo, each command implements \`execute()\` and \`undo()\`. The invoker keeps two stacks: executing pushes onto the undo stack and clears the redo stack; undo pops from undo, calls \`undo()\` and pushes onto redo. An alternative to inverse operations is storing **snapshots** (the memento pattern), which is simpler for small immutable state; Redux-style reducers with immutable state make snapshot-based undo cheap.

Redux actions (\`{ type: "cart/add", payload }\`) are serialisable commands; CQRS systems take the idea to architecture level.`,
    },
    {
      title: "State machines (the state pattern)",
      body: `When an object's behaviour depends on what state it is in, scattered booleans (\`isLoading\`, \`isError\`, \`isPaid\`) allow **impossible combinations** and every method has to re-check them. A **finite state machine** makes the states explicit and lists the allowed **transitions**: \`(currentState, event) → nextState\`. Anything not in the table is rejected.

The GoF **state** pattern implements this with one object per state that handles events; in JavaScript a **transition table** object is usually clearer. Benefits: invalid transitions are caught immediately, the table doubles as documentation (and can be drawn as a diagram), and every state is testable. Libraries such as XState add hierarchical states, guards and visualisation. A discriminated union (\`{ status: "error", error }\`) is the type-level counterpart in TypeScript.`,
      code: {
        language: "javascript",
        code: `const orderMachine = {
  pending:   { pay: "paid", cancel: "cancelled" },
  paid:      { ship: "shipped", refund: "refunded" },
  shipped:   { deliver: "delivered" },
  delivered: {},
  cancelled: {},
  refunded:  {},
};

function transition(state, event) {
  const next = orderMachine[state][event];
  if (!next) throw new Error("Cannot " + event + " when " + state);
  return next;
}`,
      },
    },
    {
      title: "Iterator and generators",
      body: `The **iterator** pattern gives a uniform way to traverse a collection without exposing its internal structure. JavaScript builds it into the language: an object is **iterable** if it has a \`[Symbol.iterator]()\` method returning an **iterator**, an object whose \`next()\` returns \`{ value, done }\`. \`for...of\`, spread, destructuring, \`Array.from\`, \`Promise.all\` and \`new Map(iterable)\` all consume this protocol.

**Generator functions** (\`function*\`) are the easiest way to write iterators: each \`yield\` produces a value and pauses the function until the next \`next()\` call. Because evaluation is **lazy**, generators can represent infinite or huge sequences (paginated API results, file lines) and process them one element at a time. \`for await...of\` and \`async function*\` extend the same idea to asynchronous sources such as streams. ES2025 added **iterator helpers** (\`.map\`, \`.filter\`, \`.take\`, \`.toArray\` on iterators), supported in Node 22+ and current browsers.`,
      code: {
        language: "javascript",
        code: `class Range {
  constructor(from, to) { this.from = from; this.to = to; }
  *[Symbol.iterator]() {
    for (let i = this.from; i <= this.to; i++) yield i;
  }
}
[...new Range(1, 3)]; // [1, 2, 3]`,
      },
    },
    {
      title: "Chain of responsibility and middleware",
      body: `In **chain of responsibility**, a request passes along a chain of handlers; each handler either handles it, transforms it, or passes it to the next one. **Middleware** is the modern form: Express (\`(req, res, next)\`), Koa (\`async (ctx, next)\`), Redux middleware, NestJS guards/interceptors and Next.js middleware all follow it.

The key property is that each handler is **independent and reorderable**: authentication, logging, rate limiting and compression are separate units composed into a pipeline. In the Koa "onion" model, code before \`await next()\` runs on the way in and code after it runs on the way out, which is how timing and error-handling middleware wrap everything after them. Order matters: an error handler or body parser in the wrong position is a common bug.`,
    },
    {
      title: "Anti-patterns: god objects, pattern-itis and friends",
      body: `An **anti-pattern** is a common response to a recurring problem that is usually ineffective or harmful. The ones most related to this module:

- **God object**: one class or module (\`AppManager\`, \`utils.js\`, \`helpers.ts\`) that knows and does everything. It has low cohesion, every change touches it, and merge conflicts concentrate there. Fix by extracting cohesive pieces along reasons to change (SRP).
- **Pattern-itis** (golden hammer): applying patterns because they exist, e.g. a \`StrategyFactoryProvider\` for a single \`if\`. Every pattern adds indirection; use one only when it removes a real pain.
- **Singleton abuse**: global mutable state disguised as a pattern (previous lesson).
- **Event spaghetti**: so much pub/sub that nobody can tell what happens when an event fires, or events trigger events in cycles. Prefer direct calls inside a module; use events across boundaries.
- **Anemic/leaky abstractions**: interfaces that just mirror one vendor's API, giving indirection without isolation.

The remedy is the same as in Module 2: keep the code simple, refactor toward a pattern when duplication or change pain appears, and refactor away from it when it no longer pays.`,
    },
  ],

  syntax: {
    body: "Minimal JavaScript shapes for each behavioral pattern in this lesson.",
    code: {
      language: "javascript",
      code: `// Strategy: pass the algorithm in
const total = (items, tax) => tax(items.reduce((s, i) => s + i.price, 0));

// Observer: subscribe, get an unsubscribe function back
const off = emitter.on("saved", (doc) => console.log(doc.id));
off();

// Command: an object with execute/undo
const addItem = (cart, item) => ({
  execute: () => cart.items.push(item),
  undo: () => cart.items.pop(),
});

// State machine: transition table
const next = machine[state]?.[event] ?? state;

// Iterator: generator function
function* ids() { let i = 0; while (true) yield ++i; }

// Middleware: (ctx, next) handlers
const logger = async (ctx, next) => { const t = Date.now(); await next(); ctx.ms = Date.now() - t; };`,
    },
  },

  examples: [
    {
      id: "strategy-shipping",
      title: "Strategy: selecting a shipping calculator at runtime",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const shippingStrategies = {
  flat: () => 4.99,
  byWeight: (order) => 2 + order.weightKg * 1.5,
  freeOver50: (order) => (order.subtotal >= 50 ? 0 : 6.99),
};

function quote(order, strategyName) {
  const strategy = shippingStrategies[strategyName];
  if (!strategy) throw new Error("No strategy " + strategyName);
  return Math.round(strategy(order) * 100) / 100;
}

const order = { subtotal: 42, weightKg: 3 };
for (const name of Object.keys(shippingStrategies)) {
  console.log(name, quote(order, name));
}

// The cheapest option is just another use of the same interface
const cheapest = Object.keys(shippingStrategies)
  .map((name) => ({ name, cost: quote(order, name) }))
  .sort((a, b) => a.cost - b.cost)[0];
console.log(cheapest);`,
      expectedOutput: `flat 4.99
byWeight 6.5
freeOver50 6.99
{ name: 'flat', cost: 4.99 }`,
      explanation: "Each strategy has the same signature `(order) => cost`, so `quote` and the \"cheapest\" logic work with any of them, including ones added later. Strategies are pure functions and can be tested in isolation.",
    },
    {
      id: "observer-store",
      title: "Observer: a tiny store with subscribe/unsubscribe",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();
  return {
    getState: () => state,
    setState(update) {
      const prev = state;
      state = { ...state, ...update };
      for (const listener of listeners) listener(state, prev);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore({ items: 0, total: 0 });

// Two independent observers: the store does not know they exist
const unsubscribeBadge = store.subscribe((s) => console.log("badge:", s.items));
store.subscribe((s, prev) => {
  if (s.total !== prev.total) console.log("analytics: total changed to", s.total);
});

store.setState({ items: 1, total: 20 });
unsubscribeBadge();                       // e.g. the component unmounted
store.setState({ items: 2, total: 20 });
store.setState({ items: 2, total: 35 });`,
      expectedOutput: `badge: 1
analytics: total changed to 20
analytics: total changed to 35`,
      explanation: "This is essentially how Redux and Zustand stores work, and React's `useSyncExternalStore` calls exactly this kind of `subscribe`. After unsubscribing, the badge listener is gone (no leak). Observers receive both new and previous state so they can react only to relevant changes.",
    },
    {
      id: "command-undo",
      title: "Command: undo and redo for a text editor",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createEditor() {
  const doc = { text: "" };
  const undoStack = [];
  const redoStack = [];

  const commands = {
    insert: (str) => ({
      execute: () => { doc.text += str; },
      undo: () => { doc.text = doc.text.slice(0, -str.length); },
      label: "insert " + JSON.stringify(str),
    }),
    clear: () => {
      let saved;
      return {
        execute: () => { saved = doc.text; doc.text = ""; },
        undo: () => { doc.text = saved; },
        label: "clear",
      };
    },
  };

  return {
    run(name, ...args) {
      const cmd = commands[name](...args);
      cmd.execute();
      undoStack.push(cmd);
      redoStack.length = 0;            // a new action invalidates the redo history
    },
    undo() {
      const cmd = undoStack.pop();
      if (!cmd) return;
      cmd.undo();
      redoStack.push(cmd);
    },
    redo() {
      const cmd = redoStack.pop();
      if (!cmd) return;
      cmd.execute();
      undoStack.push(cmd);
    },
    history: () => undoStack.map((c) => c.label),
    text: () => doc.text,
  };
}

const ed = createEditor();
ed.run("insert", "Hello");
ed.run("insert", ", world");
ed.run("clear");
console.log(JSON.stringify(ed.text()), ed.history());
ed.undo();
ed.undo();
console.log(ed.text());
ed.redo();
console.log(ed.text());
ed.run("insert", "!");
ed.redo();                               // nothing to redo after a new command
console.log(ed.text(), ed.history());`,
      expectedOutput: `"" [ 'insert "Hello"', 'insert ", world"', 'clear' ]
Hello
Hello, world
Hello, world! [ 'insert "Hello"', 'insert ", world"', 'insert "!"' ]`,
      explanation: "Each command captures what it needs to reverse itself (`clear` saves the previous text). The invoker manages two stacks; running a new command clears the redo stack, which is the behaviour users expect from every editor. Because commands carry a label, the same objects give you an action history for free.",
    },
    {
      id: "state-machine-order",
      title: "State machine: preventing impossible order states",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const transitions = {
  pending:   { pay: "paid", cancel: "cancelled" },
  paid:      { ship: "shipped", refund: "refunded" },
  shipped:   { deliver: "delivered" },
  delivered: {},
  cancelled: {},
  refunded:  {},
};

function createOrder() {
  let state = "pending";
  const log = [];
  return {
    send(event) {
      const next = transitions[state][event];
      if (!next) {
        log.push("rejected " + event + " in " + state);
        return false;
      }
      log.push(state + " -> " + next);
      state = next;
      return true;
    },
    get state() { return state; },
    can: (event) => Boolean(transitions[state][event]),
    log,
  };
}

const order = createOrder();
order.send("ship");     // cannot ship before paying
order.send("pay");
console.log(order.can("cancel"), order.can("ship"));
order.send("ship");
order.send("refund");   // too late to refund through this flow
console.log(order.state);
console.log(order.log);`,
      expectedOutput: `false true
shipped
[ 'rejected ship in pending', 'pending -> paid', 'paid -> shipped', 'rejected refund in shipped' ]`,
      explanation: "With booleans, `isPaid && isCancelled && isShipped` is representable; with a single `state` variable and a transition table it is not. `can(event)` lets the UI disable buttons from the same source of truth. Adding a state means adding one row, and the table can be reviewed by non-developers.",
    },
    {
      id: "middleware-pipeline",
      title: "Real-world: a Koa-style middleware pipeline with generators for pagination",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Chain of responsibility: compose (ctx, next) handlers like Koa
function compose(middleware) {
  return function run(ctx) {
    function dispatch(i) {
      const fn = middleware[i];
      if (!fn) return Promise.resolve();
      return Promise.resolve(fn(ctx, () => dispatch(i + 1)));
    }
    return dispatch(0);
  };
}

const trace = [];
const errorHandler = async (ctx, next) => {
  try { await next(); }
  catch (e) { ctx.status = 500; ctx.body = { error: e.message }; }
};
const logger = async (ctx, next) => {
  trace.push("-> " + ctx.path);
  await next();
  trace.push("<- " + ctx.path + " " + ctx.status);
};
const auth = async (ctx, next) => {
  if (!ctx.user) { ctx.status = 401; ctx.body = { error: "login required" }; return; }
  await next();
};

// Iterator: lazily page through results with a generator
function* paginate(items, size) {
  for (let i = 0; i < items.length; i += size) yield items.slice(i, i + size);
}
const listProducts = async (ctx) => {
  if (ctx.query.page === "boom") throw new Error("db down");
  const pages = [...paginate(["a", "b", "c", "d", "e"], 2)];
  ctx.status = 200;
  ctx.body = { page: pages[Number(ctx.query.page)], pages: pages.length };
};

const app = compose([errorHandler, logger, auth, listProducts]);

const requests = [
  { path: "/products", query: { page: "1" }, user: "ada" },
  { path: "/products", query: { page: "0" } },
  { path: "/products", query: { page: "boom" }, user: "ada" },
];
for (const ctx of requests) {
  await app(ctx);
  console.log(ctx.status, ctx.body);
}
console.log(trace);`,
      expectedOutput: `200 { page: [ 'c', 'd' ], pages: 3 }
401 { error: 'login required' }
500 { error: 'db down' }
[ '-> /products', '<- /products 200', '-> /products', '<- /products 401', '-> /products' ]`,
      explanation: "`compose` is a simplified version of `koa-compose`. Each middleware decides whether to call `next()`: `auth` short-circuits with 401, and code after `await next()` in `logger` runs on the way back out (the onion model). In the third request the handler throws, so `logger`'s post-`next` line never runs and the outer `errorHandler` converts the error into a 500. The generator yields pages lazily; spreading it collects them.",
    },
  ],

  internals: `### How generators pause

A generator function call does not run its body; it returns a **generator object** holding a suspended **execution context** (its local variables and the position in the code). Each \`next(value)\` resumes that context until the next \`yield\`, then saves it again and returns \`{ value, done: false }\`. When the body returns, \`next()\` reports \`{ value: returnValue, done: true }\`. \`for...of\` calls \`[Symbol.iterator]()\` once, then \`next()\` repeatedly, and calls \`return()\` on the iterator if the loop exits early (\`break\`, \`throw\`), which runs any \`finally\` blocks in the generator so resources are released. Async functions are built on the same suspension machinery.

### Event emitters and memory

An emitter's listener list holds **strong references** to each callback, and each callback's closure holds everything it references (often a component or request object). As long as the emitter is reachable, none of them can be garbage-collected: this is the mechanism behind listener leaks. Node's \`EventEmitter\` prints a \`MaxListenersExceededWarning\` when more than 10 listeners are added for one event, as a leak heuristic. \`addEventListener(type, fn, { signal })\` removes the listener automatically when the \`AbortController\` is aborted. Emission is **synchronous** in both \`EventEmitter\` and \`EventTarget\`: listeners run in registration order before \`emit\`/\`dispatchEvent\` returns, and a throwing listener propagates to the emitter in Node (in \`EventTarget\` it is reported instead).

### Middleware dispatch

\`koa-compose\` builds a recursive \`dispatch(i)\` exactly like the example, plus a guard that throws if \`next()\` is called twice by the same middleware. Express 5 works with callbacks rather than awaited promises, but since Express 5 a rejected promise returned from a handler is forwarded to the error-handling middleware automatically, which removed the need for wrappers like \`express-async-handler\`.`,

  mistakes: [
    {
      title: "Subscribing without unsubscribing",
      explanation: "Listeners registered by short-lived objects (components, requests) must be removed, otherwise the emitter keeps them alive and calls them on stale data. Always keep and call the unsubscribe function, or pass an `AbortSignal`.",
      wrong: {
        language: "javascript",
        code: `function mountWidget(store) {
  store.subscribe((s) => render(s)); // never removed
}`,
      },
      right: {
        language: "javascript",
        code: `function mountWidget(store) {
  const unsubscribe = store.subscribe((s) => render(s));
  return function unmount() { unsubscribe(); };
}`,
      },
    },
    {
      title: "Booleans instead of a state machine",
      explanation: "Independent flags allow impossible combinations and force every method to re-check them. A single state value with a transition table makes invalid states unrepresentable.",
      wrong: {
        language: "javascript",
        code: `const request = { isLoading: true, isError: true, data: [1, 2] };
// loading, failed and successful at once?`,
      },
      right: {
        language: "javascript",
        code: `const request = { status: "error", error: "timeout" };
// status is one of "idle" | "loading" | "success" | "error"`,
      },
    },
    {
      title: "Forgetting to clear the redo stack",
      explanation: "After undoing and then running a new command, redoing the old commands would apply them to a document they were not designed for. Running a new command must clear the redo history.",
    },
    {
      title: "Middleware that forgets `await next()`",
      explanation: "In Koa-style middleware, calling `next()` without awaiting (or without returning it) lets the response finish before downstream handlers complete, so post-processing runs too early and errors escape the error handler.",
      wrong: { language: "javascript", code: `const timing = async (ctx, next) => { const t = Date.now(); next(); ctx.ms = Date.now() - t; };` },
      right: { language: "javascript", code: `const timing = async (ctx, next) => { const t = Date.now(); await next(); ctx.ms = Date.now() - t; };` },
    },
    {
      title: "Introducing a pattern for a single case",
      explanation: "A strategy registry, factory and interface for one algorithm add three indirections and zero flexibility that is used. Start with a plain function and refactor when a second variant appears.",
    },
  ],

  bestPractices: [
    "Implement strategies as plain functions with identical signatures; use objects only when a strategy needs several methods.",
    "Return an unsubscribe function from every `subscribe`/`on`, and use `AbortSignal` with `addEventListener`.",
    "Use events across module or service boundaries, and direct calls inside a module, to avoid event spaghetti.",
    "Model lifecycles (orders, requests, connections) as explicit state machines and derive UI affordances (`can(event)`) from the table.",
    "Keep commands serialisable (`{ type, payload }`) when you may need to log, queue or replay them.",
    "Keep middleware small, single-purpose and ordered deliberately: error handling first, then logging, auth, parsing, then routes.",
  ],

  interview: [
    {
      question: "What is the difference between the observer pattern and publish/subscribe?",
      answer: "In observer, subscribers register directly with the subject and the subject calls them, so the subject holds references to its observers. In pub/sub, publishers and subscribers communicate through an intermediary (event bus or broker) using topics, and neither knows about the other. Pub/sub decouples more and works across processes (Kafka, RabbitMQ, Redis), at the cost of harder tracing and usually asynchronous delivery.",
      level: "intermediate",
    },
    {
      question: "How would you implement undo/redo?",
      answer: "Either with the command pattern (each action has `execute` and `undo`, an invoker keeps undo and redo stacks, and a new action clears the redo stack) or with snapshots (store previous immutable states, memento pattern). Commands are memory-efficient for large documents; snapshots are simpler and safe when state is immutable and small. Collaborative editors go further with operational transformation or CRDTs.",
      level: "intermediate",
    },
    {
      question: "Why use a state machine instead of boolean flags?",
      answer: "Flags multiply: n booleans allow 2^n combinations, most of them invalid, and each method must guard against them. A state machine has one state value and an explicit transition table, so invalid states and transitions are unrepresentable or rejected, the behaviour is documented in one place, and it is easy to test each transition.",
      level: "advanced",
    },
    {
      question: "Explain how Express or Koa middleware relates to design patterns.",
      answer: "It is the chain of responsibility pattern: each middleware receives the request and a `next` function, and either handles the request (ending the chain) or delegates to the next handler. In Koa's onion model code after `await next()` runs on the way out, which enables timing and centralised error handling. Middleware are also decorators of the request pipeline: they add behaviour without changing route handlers.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "event-emitter",
      title: "Build an event emitter with once()",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createEmitter()\` returning \`{ on, once, emit, listenerCount }\`:

- \`on(event, fn)\` registers a listener and returns an **unsubscribe** function.
- \`once(event, fn)\` registers a listener that runs at most once, then removes itself. It also returns an unsubscribe function.
- \`emit(event, ...args)\` calls the event's listeners in registration order with the arguments and returns \`true\` if there were any listeners, otherwise \`false\`.
- \`listenerCount(event)\` returns the number of active listeners.`,
      requirements: ["Listeners run in registration order", "Unsubscribe removes only that listener", "once listeners fire once", "emit returns a boolean"],
      input: `const e = createEmitter(); const log = []; e.once("x", (v) => log.push(v)); e.emit("x", 1); e.emit("x", 2); log`,
      expectedOutput: "[ 1 ]",
      starter: `function createEmitter() {
  return {
    on(event, fn) { return () => {}; },
    once(event, fn) { return () => {}; },
    emit(event, ...args) { return false; },
    listenerCount(event) { return 0; },
  };
}
`,
      hints: [
        "Store listeners in a `Map` from event name to an array of functions.",
        "Copy the array before iterating in `emit` (`[...list]`), so listeners that unsubscribe during emit do not skip others.",
        "Implement `once` with `on`: register a wrapper that first unsubscribes itself, then calls `fn`.",
      ],
      tests: [
        { description: "on + emit with args", call: `(() => { const e = createEmitter(); const log = []; e.on("sum", (a, b) => log.push(a + b)); e.emit("sum", 2, 3); return log; })()`, expected: [5] },
        { description: "registration order", call: `(() => { const e = createEmitter(); const log = []; e.on("x", () => log.push("a")); e.on("x", () => log.push("b")); e.emit("x"); return log; })()`, expected: ["a", "b"] },
        { description: "unsubscribe", call: `(() => { const e = createEmitter(); const log = []; const off = e.on("x", () => log.push(1)); off(); e.emit("x"); return [log.length, e.listenerCount("x")]; })()`, expected: [0, 0] },
        { description: "once fires once", call: `(() => { const e = createEmitter(); const log = []; e.once("x", (v) => log.push(v)); e.emit("x", 1); e.emit("x", 2); return log; })()`, expected: [1] },
        { description: "emit return value", call: `(() => { const e = createEmitter(); const a = e.emit("none"); e.on("y", () => {}); return [a, e.emit("y")]; })()`, expected: [false, true] },
        { description: "once listener does not skip the next listener", call: `(() => { const e = createEmitter(); const log = []; e.once("x", () => log.push("once")); e.on("x", () => log.push("on")); e.emit("x"); e.emit("x"); return log; })()`, expected: ["once", "on", "on"], hidden: true },
      ],
      solution: `function createEmitter() {
  const listeners = new Map();

  function on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, []);
    listeners.get(event).push(fn);
    return () => {
      const list = listeners.get(event);
      const index = list.indexOf(fn);
      if (index !== -1) list.splice(index, 1);
    };
  }

  function once(event, fn) {
    const off = on(event, function wrapper(...args) {
      off();
      fn(...args);
    });
    return off;
  }

  function emit(event, ...args) {
    const list = listeners.get(event);
    if (!list || list.length === 0) return false;
    for (const fn of [...list]) fn(...args);
    return true;
  }

  const listenerCount = (event) => listeners.get(event)?.length ?? 0;

  return { on, once, emit, listenerCount };
}`,
      explanation: "This mirrors Node's `EventEmitter` semantics: synchronous, ordered delivery, `emit` returns whether anyone listened, and `once` is a self-removing wrapper. Iterating over a copy matters because a `once` listener mutates the array during emission; without the copy, the listener after it would be skipped.",
    },
    {
      kind: "code",
      id: "traffic-light-machine",
      title: "Write a state machine runner",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement \`runMachine(machine, initial, events)\`. \`machine\` maps each state to an object of \`event → nextState\`. Starting from \`initial\`, apply each event in order. Invalid events are **ignored** (the state stays the same). Return an object \`{ state, visited }\` where \`visited\` lists every state entered, starting with \`initial\` (ignored events add nothing).`,
      requirements: ["Apply events in order", "Ignore events not allowed in the current state", "Track visited states"],
      input: `runMachine({ green: { timer: "yellow" }, yellow: { timer: "red" }, red: { timer: "green" } }, "green", ["timer", "honk", "timer"])`,
      expectedOutput: "{ state: 'red', visited: [ 'green', 'yellow', 'red' ] }",
      starter: `function runMachine(machine, initial, events) {
  return { state: initial, visited: [] };
}
`,
      hints: ["Keep a `state` variable and a `visited` array starting with `[initial]`.", "For each event, look up `machine[state]?.[event]`; only when it exists, update `state` and push it."],
      tests: [
        { description: "traffic light", call: `runMachine({ green: { timer: "yellow" }, yellow: { timer: "red" }, red: { timer: "green" } }, "green", ["timer", "honk", "timer"])`, expected: { state: "red", visited: ["green", "yellow", "red"] } },
        { description: "no events", call: `runMachine({ idle: {} }, "idle", [])`, expected: { state: "idle", visited: ["idle"] } },
        { description: "terminal state ignores everything", call: `runMachine({ a: { go: "done" }, done: {} }, "a", ["go", "go", "back"])`, expected: { state: "done", visited: ["a", "done"] } },
      ],
      solution: `function runMachine(machine, initial, events) {
  let state = initial;
  const visited = [initial];
  for (const event of events) {
    const next = machine[state]?.[event];
    if (next === undefined) continue;
    state = next;
    visited.push(next);
  }
  return { state, visited };
}`,
      explanation: "The whole behaviour lives in the data (`machine`); the runner is generic. Whether to ignore, log or throw on invalid events is a design decision: UIs often ignore them, while business workflows usually reject them loudly.",
    },
    {
      kind: "self-check",
      id: "refactor-god-object",
      title: "Break up a god object",
      difficulty: "hard",
      language: "javascript",
      prompt: `A legacy \`OrderManager\` (1,800 lines) has these methods: \`calculateTotal\`, \`applyCoupon\`, \`chargeStripe\`, \`chargePaypal\`, \`sendConfirmationEmail\`, \`sendSms\`, \`markShipped\`, \`markCancelled\`, \`isPaid\`/\`isShipped\`/\`isCancelled\` flags, \`exportCsv\`, \`undoLastChange\`. Every feature touches it.

Sketch a redesign using the patterns from this module. Name each new unit, the pattern it uses (if any), and how \`placeOrder\` would use them. Also name one place where you would deliberately **not** introduce a pattern.`,
      requirements: ["Split by reasons to change", "Name the pattern for each new unit", "Show the top-level orchestration", "Justify one place where a pattern is not worth it"],
      hints: ["Group the methods by who would ask for changes: pricing, payments, notifications, lifecycle, reporting.", "Payments vary by provider (strategy + adapter), notifications are reactions to events (observer), lifecycle is a state machine."],
      checklist: [
        "Pricing extracted into pure functions; coupons as strategies or a rule registry",
        "Payment providers behind one gateway interface via adapters, chosen by strategy/factory",
        "Notifications triggered by domain events (observer), not called directly from pricing code",
        "isPaid/isShipped/isCancelled replaced by a single status with a transition table",
        "CSV export moved to a separate reporting module",
        "A thin orchestration function or facade (`placeOrder`) with injected dependencies",
        "At least one justified decision not to add a pattern (e.g. no command pattern if undo is not a real requirement)",
      ],
      solution: `pricing.js         – calculateTotal(lines), coupon rules as a strategy registry { PERCENT10, FREESHIP }
payments/          – gateway interface { charge(cents) }; stripeAdapter.js, paypalAdapter.js (adapter),
                     createGateway(kind) (factory) chosen per order (strategy)
orderStatus.js     – transitions = { pending: { pay: "paid", cancel: "cancelled" }, paid: { ship: "shipped" }, ... }
events.js          – emitter: "order.paid", "order.shipped" (observer)
notifications.js   – subscribes: on("order.paid", sendConfirmationEmail); on("order.shipped", sendSms)
reports/ordersCsv.js – exportCsv(orders) (no pattern: a plain function)

placeOrder = ({ gateway, orders, events }) => async (cart, coupon) => {
  const total = applyCoupon(calculateTotal(cart.lines), coupon);
  await gateway.charge(total);
  const order = await orders.save({ ...cart, total, status: transition("pending", "pay") });
  events.emit("order.paid", order);
  return order;
};

Not introduced: undoLastChange is dropped or replaced by status transitions (refund/cancel)
because orders are business records with an audit trail, not an editor document; a command
stack would add complexity without a real requirement.`,
      explanation: "The split follows reasons to change (SRP) and puts each pattern where it removes a specific pain: provider variation, side-effect fan-out and illegal state combinations. The orchestration stays thin with injected dependencies (DIP), which also makes it straightforward to test with fakes in Module 4.",
    },
  ],

  quiz: [
    {
      id: "q-strategy-builtin",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Passing a comparator function to `Array.prototype.sort` is an example of which pattern?",
      options: ["Observer", "Strategy", "Command", "Singleton"],
      answer: 1,
      explanation: "`sort` is the context; the comparator is an interchangeable algorithm with a fixed signature, chosen by the caller.",
    },
    {
      id: "q-generator-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: {
        language: "javascript",
        code: `function* gen() {
  yield 1;
  yield 2;
  return 3;
}
console.log([...gen()]);`,
      },
      options: ["[ 1, 2, 3 ]", "[ 1, 2 ]", "[ 3 ]", "[]"],
      answer: 1,
      explanation: "Spread (like `for...of`) stops when `done` is `true` and ignores the value returned with it, so the `return 3` value is not included.",
    },
    {
      id: "q-emitter-sync",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Node's `EventEmitter.emit()` calls listeners asynchronously, after the current function finishes.",
      answer: false,
      explanation: "`emit` is synchronous: all listeners run, in registration order, before `emit` returns. Use `setImmediate` or `queueMicrotask` inside a listener if you need deferral.",
    },
    {
      id: "q-redo-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "In an editor, a user types \"a\", undoes it, types \"b\", then presses redo, and \"a\" is appended. What is the bug?",
      options: ["Undo should not push to the redo stack", "Executing a new command must clear the redo stack", "Commands need an id", "The undo stack should be a queue"],
      answer: 1,
      explanation: "Once a new action is executed, the redo history describes a branch that no longer exists. Clearing the redo stack on every new command is the standard rule.",
    },
    {
      id: "q-state-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A support ticket has `isOpen`, `isAssigned`, `isResolved` and `isClosed` flags, and bugs keep appearing where closed tickets get reassigned. What is the best design change?",
      options: ["Add more `if` checks in `assign()`", "Replace the flags with one status and an explicit transition table", "Use a singleton ticket service", "Publish an event whenever a flag changes"],
      answer: 1,
      explanation: "A state machine makes \"assign when closed\" a missing transition that is rejected automatically, instead of relying on every method remembering to check flags.",
    },
    {
      id: "q-anti-patterns",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these are anti-patterns? (Select all that apply)",
      options: ["A `utils.js` with 90 unrelated functions that everything imports", "A strategy registry with four payment strategies actually in use", "A factory, interface and provider created for one implementation nobody plans to replace", "Events triggering other events in a cycle that nobody can trace"],
      answers: [0, 2, 3],
      explanation: "A god module, speculative pattern-itis and event spaghetti are anti-patterns. A registry with several real variants is the strategy pattern doing its job.",
    },
  ],

  recap: [
    "Strategy: interchangeable algorithms behind one signature; in JavaScript usually a function or a map of functions.",
    "Observer/pub-sub: subjects notify subscribers without knowing them; always provide and use unsubscribe.",
    "Command: actions as objects enable queues, logs, retries and undo/redo (clear redo on new commands).",
    "State machines replace combinable flags with one state and an explicit transition table.",
    "Iterators and generators are built into the language; middleware is chain of responsibility.",
    "Anti-patterns such as god objects, pattern-itis and event spaghetti come from misapplied structure: add patterns only to remove real pain.",
  ],

  flashcards: [
    { id: "fc-strategy", kind: "definition", front: "Strategy pattern", back: "A family of interchangeable algorithms with the same interface, selected at runtime by the caller." },
    { id: "fc-observer-pubsub", kind: "interview", front: "Observer vs pub/sub", back: "Observer: subject calls its registered observers directly. Pub/sub: publishers and subscribers communicate via an intermediary using topics." },
    { id: "fc-iterator-protocol", kind: "syntax", front: "Make an object iterable", back: "Implement `[Symbol.iterator]()` returning an object with `next()` → `{ value, done }`; a generator method `*[Symbol.iterator]() { yield ... }` is easiest." },
    { id: "fc-god-object", kind: "mistake", front: "God object", back: "One class or module that knows and does everything; low cohesion, constant conflicts. Split it along reasons to change." },
    { id: "fc-state-machine", kind: "concept", front: "Why a transition table beats boolean flags", back: "One state value cannot represent impossible combinations, and any (state, event) pair not in the table is rejected." },
  ],

  references: [
    { label: "MDN: Iteration protocols", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols" },
    { label: "MDN: EventTarget", url: "https://developer.mozilla.org/en-US/docs/Web/API/EventTarget" },
    { label: "Node.js docs: Events (EventEmitter)", url: "https://nodejs.org/api/events.html" },
    { label: "Refactoring.Guru: Behavioral patterns", url: "https://refactoring.guru/design-patterns/behavioral-patterns" },
    { label: "Koa: middleware and the cascade", url: "https://koajs.com/" },
  ],
};

export default behavioralPatterns;
