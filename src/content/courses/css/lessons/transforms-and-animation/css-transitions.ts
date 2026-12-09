import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "css-transitions",
  title: "Transitions and Easing",
  level: "intermediate",
  minutes: 35,
  summary: "Animate between two states with transition-property, duration, timing function and delay; choose easing with cubic-bezier(), steps() and linear(); and animate elements in and out of display: none with @starting-style and transition-behavior.",
  objectives: [
    "Write transitions with the shorthand and the four longhands",
    "Choose and read easing curves: keywords, cubic-bezier(), steps() and linear()",
    "Know which properties can be interpolated and which are discrete",
    "Animate entry and exit of elements that toggle display or enter the top layer",
    "React to transition events from JavaScript",
  ],
  keyConcepts: ["transition shorthand", "transition-property / duration / timing-function / delay", "cubic-bezier()", "steps()", "linear() easing", "Animatable vs discrete properties", "@starting-style", "transition-behavior: allow-discrete", "transitionend"],

  what: `A **transition** tells the browser: "when this property's computed value changes, do not jump; interpolate from the old value to the new one over time." It is declared on the element (not on the state that changes it) with four longhands, usually combined in the \`transition\` shorthand:

- \`transition-property\`: which properties to animate (\`opacity\`, \`translate\`, \`all\`).
- \`transition-duration\`: how long (\`200ms\`, \`0.3s\`).
- \`transition-timing-function\`: the **easing** curve (\`ease\`, \`ease-out\`, \`cubic-bezier()\`, \`steps()\`, \`linear()\`).
- \`transition-delay\`: how long to wait before starting (negative values start part-way through).

A fifth longhand, \`transition-behavior: allow-discrete\`, opts discrete properties such as \`display\` into transitions.`,

  why: `State changes such as hover, focus, open/closed, selected and error happen constantly in interfaces. If they snap instantly, users lose track of what changed; if they animate smoothly, the change is understood at a glance. Transitions give you that with a single declaration and no JavaScript, and because they are driven by style changes they work with any trigger: pseudo-classes, class toggles from a framework, attribute changes, media queries.

Until recently you could not transition an element **appearing** from \`display: none\` or being removed, so dialogs and popovers needed JavaScript timing hacks. \`@starting-style\` and \`transition-behavior: allow-discrete\` (Baseline in 2024) solve that in pure CSS.`,

  how: `Whenever a style change causes the **computed value** of a property listed in \`transition-property\` to change, the browser creates a \`CSSTransition\`. It records the start value (what was on screen at that moment), the end value, the duration, delay and easing. On every frame it computes the elapsed fraction of the duration (0 → 1), passes it through the timing function to get the **progress**, and interpolates: \`value = start + (end − start) × progress\`.

If the value changes again mid-flight (the user un-hovers halfway), the running transition is replaced and a **reversing** transition starts from the current value, with its duration shortened proportionally so it does not feel sluggish. When the transition finishes, a \`transitionend\` event fires on the element.

Transitions only run between two **computed** values. An element that has just been created, or has just switched from \`display: none\`, has no "before" style, so nothing transitions unless you supply one with \`@starting-style\`.`,

  subtopics: [
    {
      title: "The shorthand and multiple transitions",
      body: `The shorthand accepts \`property duration timing-function delay\` (the first time value is the duration, the second the delay). Separate several transitions with commas. Longhands are comma-separated lists matched up by index.

Prefer listing properties explicitly instead of \`all\`: \`all\` animates every change, including ones you did not intend (colour changes from a theme switch, layout properties changed by a media query), and makes the browser check every property on every style change.`,
      code: {
        language: "css",
        code: `.button {
  transition:
    background-color 150ms ease-out,
    scale 150ms ease-out,
    box-shadow 300ms ease 50ms;   /* 50ms delay */
}
.button:hover  { background-color: #1d4ed8; box-shadow: 0 6px 16px rgb(0 0 0 / .2); }
.button:active { scale: 0.97; }`,
      },
    },
    {
      title: "Easing: keywords and cubic-bezier()",
      body: `A timing function maps elapsed time (x, 0 → 1) to progress (y). The keywords are predefined cubic Bézier curves with fixed end points (0,0) and (1,1) and two control points:

| Keyword | Equivalent |
|---|---|
| \`linear\` | \`cubic-bezier(0, 0, 1, 1)\` |
| \`ease\` (default) | \`cubic-bezier(0.25, 0.1, 0.25, 1)\` |
| \`ease-in\` | \`cubic-bezier(0.42, 0, 1, 1)\` |
| \`ease-out\` | \`cubic-bezier(0, 0, 0.58, 1)\` |
| \`ease-in-out\` | \`cubic-bezier(0.42, 0, 0.58, 1)\` |

Control-point x values must be in [0, 1]; y values may go outside that range, which creates **overshoot** (\`cubic-bezier(0.34, 1.56, 0.64, 1)\` springs past the target and settles). Rule of thumb: \`ease-out\` for things entering or responding to the user (fast start feels responsive), \`ease-in\` for things leaving, \`ease-in-out\` for things moving from one place to another on screen.`,
    },
    {
      title: "steps() and linear()",
      body: `\`steps(n, position)\` divides the duration into \`n\` equal jumps: a staircase rather than a curve. The position decides where the jumps happen: \`jump-end\`/\`end\` (default: hold the start value first), \`jump-start\`/\`start\` (jump immediately), \`jump-none\` (hold both ends; n−1 jumps) and \`jump-both\` (n+1 jumps). Used for sprite-sheet animations, typewriter effects and ticking clocks.

\`linear()\` (Baseline since late 2023) takes a list of progress values, optionally with percentages, and interpolates linearly between them: \`linear(0, 0.25 75%, 1)\`. With enough points it approximates any curve, including **springs and bounces** that a single cubic Bézier cannot express. Tools generate the point lists for you.`,
      code: {
        language: "css",
        code: `.sprite  { animation: walk 0.8s steps(8) infinite; }
.counter { transition: --n 1s steps(10, jump-none); }
.bounce  {
  transition: translate 600ms linear(0, 0.36 9%, 1 25%, 0.79 33%, 1 46%, 0.94 55%, 1 70%, 1);
}`,
      },
    },
    {
      title: "What can be transitioned",
      body: `A property is **interpolable** when the browser knows how to compute an intermediate value: lengths, percentages, numbers, colours, transforms, shadows, \`clip-path\` shapes with matching structure, grid track sizes, and **registered** custom properties (via \`@property\` with a \`syntax\`). Unregistered custom properties are just strings and flip at the midpoint.

Discrete properties (\`display\`, \`visibility\`, \`font-family\`, \`content-visibility\`, \`overlay\`) cannot be interpolated. By default they do not transition at all. With \`transition-behavior: allow-discrete\` they flip at 50% of the duration, except that \`display\` and \`content-visibility\` are special-cased to stay visible for the **whole** transition when going to \`none\`/\`hidden\`, and flip at the start when going from it.

\`height: auto\` historically could not be animated because \`auto\` is not a length. The new \`interpolate-size: allow-keywords\` (Chromium 129+, not yet in all engines) and the \`calc-size()\` function address this; as a cross-browser fallback, use a grid with \`grid-template-rows: 0fr\` → \`1fr\`.`,
    },
    {
      title: "Entry and exit: @starting-style and allow-discrete",
      body: `To animate an element **in** when it is first rendered or switches away from \`display: none\`, declare its "before" values in an \`@starting-style\` block. To animate it **out** before \`display: none\` takes effect, transition \`display\` (and, for dialogs and popovers, \`overlay\`) with \`allow-discrete\` so the element stays rendered until the other properties finish.

\`@starting-style\` and \`transition-behavior\` are Baseline (Chrome 117, Safari 17.4, Firefox 129). In older browsers the element simply appears and disappears without animation, which is a safe fallback.`,
      code: {
        language: "css",
        code: `[popover] {
  opacity: 0;
  translate: 0 8px;
  transition: opacity 200ms, translate 200ms, display 200ms allow-discrete, overlay 200ms allow-discrete;
}
[popover]:popover-open { opacity: 1; translate: 0 0; }
@starting-style {
  [popover]:popover-open { opacity: 0; translate: 0 8px; }
}`,
      },
    },
    {
      title: "Transition events",
      body: `Four events fire on the element: \`transitionrun\` (created, possibly still in its delay), \`transitionstart\` (delay over), \`transitionend\` (finished) and \`transitioncancel\` (removed before finishing, e.g. the property changed back or the element became \`display: none\`). Each event's \`propertyName\` tells you which property finished, and events bubble, so check \`event.target\`.

Do not rely solely on \`transitionend\` to clean up state: it never fires if the transition is cancelled, if the duration is 0, or if the user's reduced-motion styles removed the transition. \`element.getAnimations()\` returns running \`CSSTransition\` objects whose \`finished\` promise is a more robust alternative.`,
      code: {
        language: "javascript",
        code: `panel.classList.add("is-closing");
await Promise.allSettled(panel.getAnimations().map((a) => a.finished));
panel.hidden = true;`,
      },
    },
  ],

  syntax: {
    body: "The transition shorthand and longhands:",
    code: {
      language: "css",
      code: `/* transition: <property> <duration> <timing-function> <delay> [allow-discrete] */
.el {
  transition: opacity 200ms ease-out, translate 300ms cubic-bezier(0.2, 0.8, 0.2, 1) 50ms;

  /* equivalent longhands (lists matched by index) */
  transition-property: opacity, translate;
  transition-duration: 200ms, 300ms;
  transition-timing-function: ease-out, cubic-bezier(0.2, 0.8, 0.2, 1);
  transition-delay: 0s, 50ms;
  transition-behavior: normal;       /* or allow-discrete */
}

@starting-style { .el { opacity: 0; } }   /* "before" style for first render */`,
    },
  },

  examples: [
    {
      id: "focus-ring",
      title: "A smooth focus and hover state",
      level: "basic",
      language: "css",
      code: `.input {
  border: 2px solid #cbd5e1;
  outline: 3px solid transparent;
  transition: border-color 150ms ease-out, outline-color 150ms ease-out;
}
.input:hover { border-color: #94a3b8; }
.input:focus-visible { border-color: #2563eb; outline-color: rgb(37 99 235 / 0.3); }`,
      explanation: "The transition lives on the base rule, so it runs in both directions: into hover/focus and back out. Starting from a transparent outline (rather than `outline: none`) gives the browser two colours to interpolate between.",
    },
    {
      id: "easing-eval",
      title: "Evaluating the easing keywords",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A cubic-bezier easing: find t where x(t) = time fraction, return y(t).
function cubicBezier(x1, y1, x2, y2) {
  const bx = (t) => 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3;
  const by = (t) => 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
  return (x) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) {          // x(t) is monotonic: binary search works
      const mid = (lo + hi) / 2;
      if (bx(mid) < x) lo = mid; else hi = mid;
    }
    return by((lo + hi) / 2);
  };
}

const curves = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};
console.log("time:        25%    50%    75%");
for (const [name, points] of Object.entries(curves)) {
  const f = cubicBezier(...points);
  console.log(name.padEnd(12), [0.25, 0.5, 0.75].map((x) => f(x).toFixed(3)).join("  "));
}`,
      expectedOutput: `time:        25%    50%    75%
linear       0.250  0.500  0.750
ease         0.409  0.802  0.960
ease-in      0.093  0.315  0.622
ease-out     0.378  0.685  0.907
ease-in-out  0.129  0.500  0.871`,
      explanation: "Halfway through a 400ms `ease` transition, the element has already covered 80% of the distance. That is why the default `ease` feels snappy and why `ease-in` feels sluggish for elements responding to a click: only 31.5% done at the halfway point. Browsers solve x(t) = time numerically, much like this binary search.",
    },
    {
      id: "steps-js",
      title: "How steps() positions its jumps",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function steps(n, position = "jump-end") {
  const jumps = position === "jump-none" ? n - 1 : position === "jump-both" ? n + 1 : n;
  return (p) => {
    let step = Math.floor(p * n);
    if (position === "jump-start" || position === "jump-both") step += 1;
    step = Math.min(Math.max(step, 0), jumps);
    return step / jumps;
  };
}

const samples = [0, 0.2, 0.4, 0.6, 0.8, 1];
for (const pos of ["jump-end", "jump-start", "jump-none", "jump-both"]) {
  const f = steps(4, pos);
  console.log(pos.padEnd(10), samples.map((p) => f(p).toFixed(2)).join(" "));
}`,
      expectedOutput: `jump-end   0.00 0.00 0.25 0.50 0.75 1.00
jump-start 0.25 0.25 0.50 0.75 1.00 1.00
jump-none  0.00 0.00 0.33 0.67 1.00 1.00
jump-both  0.20 0.20 0.40 0.60 0.80 1.00`,
      explanation: "`steps(4)` (jump-end) holds the start value for the first quarter, so the final value is shown only at the very end. `jump-start` jumps immediately. `jump-none` holds both ends, giving 3 jumps across 4 intervals, which is what you want for a counter that should show both its first and last value for a full step.",
    },
    {
      id: "dialog-enter-exit",
      title: "Real-world: animating a <dialog> in and out",
      level: "real-world",
      language: "css",
      code: `dialog {
  opacity: 0;
  scale: 0.96;
  transition:
    opacity 200ms ease-in,
    scale 200ms ease-in,
    display 200ms allow-discrete,
    overlay 200ms allow-discrete;
}
dialog[open] {
  opacity: 1;
  scale: 1;
  transition-timing-function: ease-out;   /* enter fast, leave gently */
}
@starting-style {
  dialog[open] { opacity: 0; scale: 0.96; }
}

dialog::backdrop {
  background: rgb(0 0 0 / 0);
  transition: background-color 200ms, display 200ms allow-discrete, overlay 200ms allow-discrete;
}
dialog[open]::backdrop { background: rgb(0 0 0 / 0.5); }
@starting-style { dialog[open]::backdrop { background: rgb(0 0 0 / 0); } }

@media (prefers-reduced-motion: reduce) {
  dialog, dialog::backdrop { transition-duration: 0s; }
}`,
      explanation: "On `showModal()` the dialog goes from `display: none` to `block`; `@starting-style` supplies the \"before\" values so opacity and scale animate in. On `close()`, `display` and `overlay` (which keeps it in the top layer) are transitioned with `allow-discrete`, so the dialog stays visible and on top until the fade-out finishes. No JavaScript timers are needed.",
    },
  ],

  visualization: {
    id: "css-animation",
    caption: "Switch to **transition** mode and compare timing functions with the same duration. Watch where the box is at the halfway mark for `ease-out` versus `ease-in`, and how `steps(4)` jumps instead of gliding. Increase the delay to see the box wait before starting.",
  },

  internals: `### Where transitions come from

Transitions are created during **style recalculation**. When the engine computes new styles for an element, it compares each property in \`transition-property\` with the value it computed in the previous style update. If they differ and are interpolable (or \`allow-discrete\` is set), it creates a transition from the **currently displayed** value (which may be mid-transition) to the new one. This is why changing a class and its "after" value within the same JavaScript task does not animate: the browser only sees the final computed value at the next style recalc. Forcing a style flush in between (e.g. reading \`getComputedStyle(el).opacity\`) is the old workaround; \`@starting-style\` is the modern one.

### Reversing shortening

If a transition is interrupted and reversed (hover in, then out halfway), the spec's *reversing shortening factor* scales the reverse duration by how far the original got, so a half-finished 400ms hover reverses in about 200ms instead of a full 400ms.

### Compositor-driven transitions

Transitions on \`transform\`, \`translate\`, \`rotate\`, \`scale\`, \`opacity\` and (in some engines) \`filter\` can be handed to the compositor thread, which ticks the animation independently of the main thread. Transitions on \`width\`, \`top\` or \`margin\` re-run layout every frame on the main thread, and transitions on \`background-color\` or \`box-shadow\` repaint every frame.`,

  mistakes: [
    {
      title: "Putting the transition only on the :hover rule",
      explanation: "The transition applies only while the hover rule matches, so the element animates in but snaps back out.",
      wrong: { language: "css", code: `.link:hover { color: crimson; transition: color 200ms; }` },
      right: { language: "css", code: `.link { transition: color 200ms; }\n.link:hover { color: crimson; }` },
    },
    {
      title: "Transitioning from display: none without a starting style",
      explanation: "An element switching from `display: none` has no previous computed style, so its opacity jumps straight to 1.",
      wrong: { language: "css", code: `.toast { display: none; opacity: 0; transition: opacity .3s; }\n.toast.show { display: block; opacity: 1; } /* no fade */` },
      right: { language: "css", code: `.toast { display: none; opacity: 0; transition: opacity .3s, display .3s allow-discrete; }\n.toast.show { display: block; opacity: 1; }\n@starting-style { .toast.show { opacity: 0; } }` },
    },
    {
      title: "transition: all",
      explanation: "`all` animates unintended changes (a theme switch, a media-query width change) and can animate expensive layout properties. List what you mean.",
      wrong: { language: "css", code: `.card { transition: all 300ms; }` },
      right: { language: "css", code: `.card { transition: translate 300ms ease-out, box-shadow 300ms ease-out; }` },
    },
    {
      title: "Waiting only for transitionend",
      explanation: "`transitionend` never fires if the transition is cancelled, has zero duration, or was removed by reduced-motion styles, leaving UI stuck in an intermediate state.",
      wrong: { language: "javascript", code: `el.classList.add("closing");\nel.addEventListener("transitionend", () => el.remove());` },
      right: { language: "javascript", code: `el.classList.add("closing");\nawait Promise.allSettled(el.getAnimations().map((a) => a.finished));\nel.remove();` },
    },
  ],

  bestPractices: [
    "Declare transitions on the base state so they run in both directions.",
    "List properties explicitly instead of `all`, and prefer transform and opacity.",
    "Keep UI feedback transitions short: roughly 100–200ms for hovers and toggles, 200–400ms for larger panels.",
    "Use `ease-out` for entering and responsive feedback, `ease-in` for exiting.",
    "Use `@starting-style` and `allow-discrete` for entry/exit animations instead of JavaScript timeouts.",
    "Register custom properties with `@property` when you want to transition them.",
    "Reduce or remove motion under `prefers-reduced-motion: reduce`.",
  ],

  interview: [
    {
      question: "Why does adding an element to the DOM with a class that sets `opacity: 1` not fade it in, even though the base style has `opacity: 0` and a transition?",
      answer: "A transition needs a before-change computed value. A newly inserted element (or one leaving `display: none`) has no previous style, so the browser computes `opacity: 1` straight away and there is nothing to interpolate from. Fix it with `@starting-style { .el { opacity: 0 } }`, or historically by forcing a style flush between insertion and adding the class.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `steps(4, jump-start)` and `steps(4, jump-end)`?",
      answer: "Both divide the duration into four intervals. `jump-end` (the default) holds the starting value during the first interval and reaches the final value only at the end. `jump-start` jumps to the first step immediately and holds the final value during the last interval.",
      level: "intermediate",
    },
    {
      question: "How do you animate an element out before it gets `display: none`?",
      answer: "Add `display` to the transition list with `transition-behavior: allow-discrete` (shorthand: `display 300ms allow-discrete`). For `display` going to `none`, the browser keeps the old value for the whole duration, so the other properties can animate out first. For dialogs and popovers also transition `overlay` the same way so the element stays in the top layer until the exit finishes.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "steps-easing",
      title: "Implement steps() easing",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`stepsEasing(n, position)\` that returns a function \`(p) => progress\` for \`p\` in [0, 1], following the CSS \`steps()\` rules:

- \`jump-end\` (default): n jumps, first jump at the end of the first interval.
- \`jump-start\`: n jumps, first jump at p = 0.
- \`jump-none\`: n − 1 jumps; both the start and end values are held for a full interval.
- \`jump-both\`: n + 1 jumps.

Algorithm: \`step = floor(p × n)\`, add 1 for jump-start/jump-both, clamp to [0, jumps], return \`step / jumps\`. Round the result to 4 decimal places.`,
      requirements: ["Return a function", "Support all four positions", "Default position is jump-end", "Round to 4 decimals"],
      input: `stepsEasing(4, "jump-end")(0.6)`,
      expectedOutput: `0.5`,
      starter: `function stepsEasing(n, position = "jump-end") {
  return (p) => Math.floor(p * n) / n;
}
`,
      hints: [
        "The number of jumps depends on the position: n, n − 1 or n + 1.",
        "jump-start and jump-both shift the step index by one.",
        "Clamp with `Math.min(Math.max(step, 0), jumps)` and round with `Math.round(x * 10000) / 10000`.",
      ],
      tests: [
        { description: "jump-end in the middle", call: `stepsEasing(4)(0.6)`, expected: 0.5 },
        { description: "jump-start jumps immediately", call: `stepsEasing(4, "jump-start")(0)`, expected: 0.25 },
        { description: "jump-start reaches 1 before the end", call: `stepsEasing(4, "jump-start")(0.8)`, expected: 1 },
        { description: "jump-none uses n - 1 jumps", call: `stepsEasing(4, "jump-none")(0.5)`, expected: 0.6667 },
        { description: "jump-none ends at 1", call: `stepsEasing(4, "jump-none")(1)`, expected: 1, hidden: true },
        { description: "jump-both starts above 0", call: `stepsEasing(4, "jump-both")(0.1)`, expected: 0.2, hidden: true },
      ],
      solution: `function stepsEasing(n, position = "jump-end") {
  const jumps = position === "jump-none" ? n - 1 : position === "jump-both" ? n + 1 : n;
  return (p) => {
    let step = Math.floor(p * n);
    if (position === "jump-start" || position === "jump-both") step += 1;
    step = Math.min(Math.max(step, 0), jumps);
    return Math.round((step / jumps) * 10000) / 10000;
  };
}`,
      explanation: "This mirrors the algorithm in CSS Easing Functions Level 1: the input is divided into n intervals, the position keyword decides whether to add a jump at the start and how many distinct output levels exist, and the step is clamped so the output stays in [0, 1].",
    },
    {
      kind: "self-check",
      id: "accordion-transition",
      title: "Animate a disclosure panel open and closed",
      difficulty: "hard",
      language: "css",
      prompt: "A `.panel` element is shown with the class `.is-open` and is otherwise `display: none`. Write CSS so it fades and slides down 8px when opening (ease-out, 200ms) and fades out when closing (ease-in, 150ms) without JavaScript timers. Users with reduced-motion preferences should get an instant toggle.",
      requirements: ["Entry animation from display: none", "Exit animation before display: none applies", "Different easing for entry and exit", "Reduced-motion fallback"],
      hints: [
        "The open state needs `@starting-style` for its before-values.",
        "Transition `display` with `allow-discrete`; put the exit timing on the base rule and the entry timing on `.is-open`.",
      ],
      checklist: [
        "Base `.panel` has `display: none`, `opacity: 0` and the closing transition (150ms ease-in) including `display 150ms allow-discrete`",
        "`.panel.is-open` sets `display: block`, `opacity: 1`, `translate: 0 0` and a 200ms ease-out transition",
        "`@starting-style` sets `opacity: 0` and `translate: 0 -8px` for `.panel.is-open`",
        "Only `opacity` and `translate`/`transform` are animated (no `height`, `top` or `all`)",
        "A `prefers-reduced-motion: reduce` query sets the durations to 0s or removes the transitions",
      ],
      solution: `.panel {
  display: none;
  opacity: 0;
  translate: 0 -8px;
  transition: opacity 150ms ease-in, translate 150ms ease-in, display 150ms allow-discrete;
}
.panel.is-open {
  display: block;
  opacity: 1;
  translate: 0 0;
  transition: opacity 200ms ease-out, translate 200ms ease-out, display 200ms allow-discrete;
}
@starting-style {
  .panel.is-open { opacity: 0; translate: 0 -8px; }
}
@media (prefers-reduced-motion: reduce) {
  .panel, .panel.is-open { transition-duration: 0s; }
}`,
      explanation: "The transition that runs is the one on the **destination** style: opening uses `.is-open`'s 200ms ease-out, closing uses the base rule's 150ms ease-in. `@starting-style` gives the opening transition a start value, and `display ... allow-discrete` keeps the panel rendered until the fade-out completes.",
    },
  ],

  quiz: [
    {
      id: "q-destination",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`.a { transition: opacity 1s } .a:hover { opacity: .5; transition: opacity 100ms }`. How long does the fade take when the pointer **leaves**?",
      options: ["100ms", "1s", "550ms", "No transition"],
      answer: 1,
      optionNotes: ["100ms applies when entering hover, because the destination style is the hover rule.", null, "Durations are never averaged.", null],
      explanation: "The transition used is the one in the style being transitioned **to**. Leaving hover, the destination is the base rule with 1s.",
    },
    {
      id: "q-ease-default",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the default `transition-timing-function`? (one word)",
      accepted: ["ease"],
      explanation: "The initial value is `ease`, i.e. `cubic-bezier(0.25, 0.1, 0.25, 1)`.",
    },
    {
      id: "q-discrete",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are interpolable without `allow-discrete`? (Select all that apply)",
      options: ["opacity", "display", "background-color", "an unregistered custom property `--x`"],
      answers: [0, 2],
      optionNotes: [null, "Discrete: needs allow-discrete and flips rather than interpolating.", null, "Unregistered custom properties are token strings; register with @property to interpolate."],
      explanation: "Numbers and colours interpolate. `display` is discrete; custom properties interpolate only when registered with a typed `syntax`.",
    },
    {
      id: "q-shorthand-bug",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does `transition: 200ms 1s opacity` wait a second before animating?",
      options: ["The browser default delay is 1s", "The second time value is the delay", "Opacity is slow to animate", "It is invalid and ignored"],
      answer: 1,
      explanation: "In the shorthand, the first time is the duration and the second time is the delay. Order of the property name does not matter.",
    },
    {
      id: "q-starting-style",
      format: "boolean",
      category: "scenario",
      difficulty: "medium",
      prompt: "`@starting-style` rules are used only when an element is first styled (or leaves display: none), not on every state change.",
      answer: true,
      explanation: "They provide the before-change style for elements that had no previous style; normal state changes already have one.",
    },
  ],

  recap: [
    "A transition interpolates a property between its old and new computed value; declare it on the base rule.",
    "Shorthand: property, duration, timing function, delay (first time = duration, second = delay).",
    "Easing maps time to progress: keywords are cubic-bezier presets; steps() makes staircases; linear() approximates springs.",
    "Only interpolable values glide; discrete ones need `transition-behavior: allow-discrete`.",
    "`@starting-style` gives new or previously hidden elements a starting value; transition `display`/`overlay` to animate exits.",
    "Prefer `getAnimations()` / `finished` over relying solely on `transitionend`.",
  ],

  flashcards: [
    { id: "fc-ease-out", kind: "concept", front: "Which easing suits elements entering or responding to a click?", back: "`ease-out`: fast start, gentle finish." },
    { id: "fc-starting", kind: "syntax", front: "How do you give a newly shown element an initial opacity for a transition?", back: "`@starting-style { .el { opacity: 0; } }`" },
    { id: "fc-hover-only", kind: "mistake", front: "Why does my hover animate in but snap back?", back: "The `transition` is only on the `:hover` rule. Move it to the base rule." },
    { id: "fc-steps", kind: "definition", front: "What does `steps(n, jump-none)` do?", back: "n intervals with n − 1 jumps, holding both the start and end values for a full interval." },
  ],

  references: [
    { label: "MDN: Using CSS transitions", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transitions/Using_CSS_transitions" },
    { label: "MDN: <easing-function>", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/easing-function" },
    { label: "MDN: @starting-style", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@starting-style" },
    { label: "MDN: transition-behavior", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/transition-behavior" },
    { label: "W3C: CSS Transitions Level 2", url: "https://www.w3.org/TR/css-transitions-2/" },
  ],
};

export default lesson;
