import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "keyframe-animations",
  title: "Keyframe Animations, Performance and Motion Preferences",
  level: "advanced",
  minutes: 45,
  summary: "Define multi-step animations with @keyframes and the animation-* properties, control timing with fill-mode, iteration and direction, keep motion smooth by animating compositor-friendly properties, respect prefers-reduced-motion, and meet scroll-driven animations and view transitions.",
  objectives: [
    "Write @keyframes rules and configure them with every animation-* longhand",
    "Predict an animation's state before, during and after it runs using fill-mode, iteration-count and direction",
    "Explain the layout, paint and composite stages and choose properties that animate on the compositor",
    "Use will-change sparingly and honour prefers-reduced-motion",
    "Drive animations from scroll position with animation-timeline and know where view transitions fit",
  ],
  keyConcepts: ["@keyframes", "animation shorthand", "animation-fill-mode", "animation-iteration-count / direction", "animation-play-state", "Layout / paint / composite", "will-change", "prefers-reduced-motion", "animation-timeline: scroll() / view()", "View Transitions"],

  what: `A **keyframe animation** describes a sequence of styles over time, independent of any state change. You name a set of keyframes with \`@keyframes\`, listing styles at percentages of the animation (\`from\` = 0%, \`to\` = 100%), then attach it to elements with the \`animation-*\` properties: name, duration, timing function, delay, iteration count, direction, fill mode, play state, plus the newer \`animation-composition\` and \`animation-timeline\`.

Unlike a transition, an animation starts as soon as the \`animation-name\` applies, can loop, can have any number of intermediate steps, and can run on a timeline other than time, such as the scroll position of a container.`,

  why: `Loading spinners, skeleton shimmers, attention pulses, staggered list entrances, marquee tickers and onboarding illustrations all need motion that is not a simple A → B change. Keyframes express that declaratively, and the browser can often run them entirely off the main thread, so they keep playing smoothly while JavaScript is busy hydrating a page.

Motion also has costs: janky animations make products feel broken, and large or continuous motion can trigger nausea and dizziness for people with vestibular disorders. Knowing which properties are cheap to animate and how to respect \`prefers-reduced-motion\` is part of building animation responsibly. WCAG 2.2 success criterion 2.3.3 asks that motion triggered by interaction can be disabled.`,

  how: `When an element's computed \`animation-name\` refers to an existing \`@keyframes\` rule, the browser creates a \`CSSAnimation\` attached to the document timeline. On every frame it computes the **local time** (current time minus start time), works out the **phase** (before, active or after), the **current iteration** and the **iteration progress** (0 → 1, flipped for reversed iterations), applies the timing function, finds the two keyframes surrounding that progress and interpolates between them.

The timing function in \`animation-timing-function\` applies **between each pair of keyframes**, not across the whole animation, and a keyframe can override it for the segment that starts at that keyframe.

Animated values sit high in the cascade: they override all normal author declarations (even ones with higher specificity) but lose to \`!important\` declarations and to running transitions.`,

  subtopics: [
    {
      title: "@keyframes and the animation longhands",
      body: `Keyframe selectors are \`from\`, \`to\` and percentages; several can share a block (\`0%, 100% { ... }\`). Properties omitted from the 0% or 100% keyframe are taken from the element's underlying style. \`!important\` inside keyframes is ignored.

| Longhand | Purpose | Initial |
|---|---|---|
| \`animation-name\` | Which \`@keyframes\` to run | \`none\` |
| \`animation-duration\` | Length of one iteration | \`0s\` (\`auto\` for scroll timelines) |
| \`animation-timing-function\` | Easing per keyframe segment | \`ease\` |
| \`animation-delay\` | Wait before starting; negative starts mid-way | \`0s\` |
| \`animation-iteration-count\` | Number of runs, may be fractional or \`infinite\` | \`1\` |
| \`animation-direction\` | \`normal\`, \`reverse\`, \`alternate\`, \`alternate-reverse\` | \`normal\` |
| \`animation-fill-mode\` | Apply keyframe styles before/after running | \`none\` |
| \`animation-play-state\` | \`running\` or \`paused\` | \`running\` |
| \`animation-composition\` | \`replace\`, \`add\` or \`accumulate\` with the underlying value | \`replace\` |
| \`animation-timeline\` | Time source: \`auto\`, \`scroll()\`, \`view()\`, a named timeline | \`auto\` |

In the shorthand, the first time is the duration and the second the delay. \`animation-timeline\` is a reset-only sub-property of the shorthand, so declare it **after** \`animation\`.`,
    },
    {
      title: "fill-mode, iteration and direction",
      body: `By default an animation has no effect during its delay and snaps back to the underlying style when it ends. \`animation-fill-mode\` changes that:

- \`backwards\`: during the delay, apply the first keyframe of the first iteration (taking direction into account).
- \`forwards\`: after the end, keep the last computed keyframe values.
- \`both\`: both of the above.

\`animation-direction: alternate\` plays odd-numbered iterations forwards and even-numbered ones backwards, which, with \`infinite\` iterations, gives a smooth ping-pong without duplicating keyframes. With \`forwards\`, the final state depends on direction and count: \`alternate\` with 2 iterations ends at the **0%** keyframe.

\`animation-play-state: paused\` freezes the animation at its current point; switching back to \`running\` resumes from there. A common pattern pauses decorative loops when they are off-screen or when the user hovers.`,
      code: {
        language: "css",
        code: `.toast {
  animation: slide-in 300ms ease-out 1s both; /* hidden during the 1s delay, stays visible after */
}
.pulse { animation: pulse 1.2s ease-in-out infinite alternate; }
.pulse:hover { animation-play-state: paused; }`,
      },
    },
    {
      title: "Layout, paint and composite: what is cheap to animate",
      body: `Each frame the browser may run **style → layout → paint → composite**. Animating a property re-runs every stage from the one it affects:

| Stage triggered | Example properties | Cost per frame |
|---|---|---|
| Layout | \`width\`, \`height\`, \`top\`, \`left\`, \`margin\`, \`padding\`, \`font-size\` | Highest: geometry of this and other elements recomputed, then paint |
| Paint | \`color\`, \`background-color\`, \`box-shadow\`, \`border-radius\`, \`background-position\` | Medium: pixels redrawn |
| Composite only | \`transform\`, \`translate\`, \`rotate\`, \`scale\`, \`opacity\` (and \`filter\` in most engines) | Lowest: GPU moves or blends an existing layer |

Composite-only animations can run on the **compositor thread**, so they stay smooth even during long JavaScript tasks. To fake expensive effects cheaply: animate \`scale\` instead of width/height, \`translate\` instead of top/left, and the \`opacity\` of a pre-rendered shadow layer instead of \`box-shadow\`.`,
    },
    {
      title: "will-change",
      body: `\`will-change: transform, opacity\` hints that a property is about to change so the browser can promote the element to its own layer in advance, avoiding a first-frame hiccup. It is a hint for **specific, imminent** animations, not a general optimisation: every layer costs GPU memory, and \`will-change: transform\` also creates a stacking context and a containing block for fixed descendants, just as a real transform would.

Apply it shortly before the animation (e.g. on \`:hover\` of the parent or from JavaScript) and remove it afterwards, or keep it only on a few elements that animate constantly. Browsers already promote elements running transform/opacity animations automatically.`,
    },
    {
      title: "prefers-reduced-motion",
      body: `Operating systems expose a "reduce motion" setting, and CSS reads it with \`@media (prefers-reduced-motion: reduce)\`. The goal is not to remove all animation but to remove **vestibular triggers**: large movements, parallax, zooms, spins and auto-playing loops. Fades and colour changes are usually fine.

Two common patterns: opt-in motion (\`@media (prefers-reduced-motion: no-preference) { ... }\` wraps all motion), or a global safety net that shortens everything. In JavaScript, \`matchMedia("(prefers-reduced-motion: reduce)")\` lets you skip JS-driven animation too.`,
      code: {
        language: "css",
        code: `@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`,
      },
    },
    {
      title: "Scroll-driven animations and view transitions",
      body: `**Scroll-driven animations** replace the time-based timeline with scroll progress: \`animation-timeline: scroll()\` maps the nearest scroll container's position (0% at the top, 100% at the bottom) to the animation's progress; \`animation-timeline: view()\` maps an element's journey through the scrollport (entering → exiting), refined with \`animation-range: entry 0% cover 40%\`. They run on the compositor and need no scroll listeners. Support: Chrome/Edge 115+ and Safari 26; Firefox has it behind a flag as of late 2026, so treat them as progressive enhancement inside \`@supports (animation-timeline: view())\`.

**View transitions** animate between two DOM states (or two pages). \`document.startViewTransition(() => updateDom())\` snapshots the old state, applies the update, and cross-fades between snapshots; elements with matching \`view-transition-name\` morph between their old and new positions. You style them with pseudo-elements such as \`::view-transition-old(card)\`. Same-document view transitions are Baseline (Firefox 144 shipped them in 2025); cross-document transitions (\`@view-transition { navigation: auto; }\`) work in Chromium and Safari.`,
      code: {
        language: "css",
        code: `@supports (animation-timeline: view()) {
  .reveal {
    animation: fade-up linear both;
    animation-timeline: view();
    animation-range: entry 0% cover 30%;
  }
}
@keyframes fade-up { from { opacity: 0; translate: 0 2rem; } }

.progress-bar {
  transform-origin: left;
  animation: grow linear both;
  animation-timeline: scroll(root block);
}
@keyframes grow { from { scale: 0 1; } }`,
      },
    },
  ],

  syntax: {
    body: "Defining and applying keyframes:",
    code: {
      language: "css",
      code: `@keyframes pulse {
  from { scale: 1; }
  50%  { scale: 1.08; animation-timing-function: ease-in; } /* easing for 50% → 100% */
  to   { scale: 1; }
}

/* animation: name duration timing-function delay iteration-count direction fill-mode play-state */
.badge {
  animation: pulse 1.5s ease-out 200ms infinite alternate both running;
}

/* several animations at once, comma-separated */
.loader { animation: spin 1s linear infinite, fade-in 300ms ease-out; }

/* after the shorthand: */
.reveal { animation: fade-up linear both; animation-timeline: view(); }`,
    },
  },

  examples: [
    {
      id: "spinner",
      title: "A loading spinner",
      level: "basic",
      language: "css",
      code: `.spinner {
  width: 2rem;
  aspect-ratio: 1;
  border: 3px solid rgb(0 0 0 / 0.15);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: spin 800ms linear infinite;
}
@keyframes spin {
  to { rotate: 1turn; }
}`,
      explanation: "Only the `to` keyframe is needed: the 0% state is taken from the element's own style (`rotate: none`). `linear` timing avoids a speed-up and slow-down on every turn, and rotating is compositor-only, so the spinner keeps turning even while the main thread is busy.",
    },
    {
      id: "keyframe-interp",
      title: "Interpolating between keyframes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// @keyframes bounce { 0% { translate: 0 } 40% { translate: 0 -100px } 70% { translate: 0 -30px } 100% { translate: 0 } }
const keyframes = [
  { offset: 0, y: 0 },
  { offset: 0.4, y: -100 },
  { offset: 0.7, y: -30 },
  { offset: 1, y: 0 },
];

// Linear timing: find the surrounding keyframes and interpolate within that segment.
function valueAt(progress) {
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i], b = keyframes[i + 1];
    if (progress <= b.offset) {
      const local = (progress - a.offset) / (b.offset - a.offset); // 0..1 inside the segment
      return Math.round(a.y + (b.y - a.y) * local);
    }
  }
  return keyframes[keyframes.length - 1].y;
}

for (const p of [0, 0.2, 0.4, 0.55, 0.7, 0.85, 1]) {
  console.log(String(Math.round(p * 100)).padStart(3) + "% → translate: 0 " + valueAt(p) + "px");
}`,
      expectedOutput: `  0% → translate: 0 0px
 20% → translate: 0 -50px
 40% → translate: 0 -100px
 55% → translate: 0 -65px
 70% → translate: 0 -30px
 85% → translate: 0 -15px
100% → translate: 0 0px`,
      explanation: "The browser finds which segment the progress falls in, converts it to a 0–1 position within that segment, applies the timing function to that local position (linear here), and interpolates. This is why `animation-timing-function: ease` applies to **each** segment: with ease, the element would slow down and speed up around every keyframe.",
    },
    {
      id: "fill-mode-js",
      title: "What fill-mode does before and after",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// animation: fade 1s linear 500ms <fill-mode>;  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
// The element's own style is opacity: 0.4 (what shows when the animation has no effect).
function opacityAt(t, fill) {
  const delay = 500, duration = 1000, underlying = 0.4;
  if (t < delay) return fill === "backwards" || fill === "both" ? 0 : underlying;
  if (t >= delay + duration) return fill === "forwards" || fill === "both" ? 1 : underlying;
  return (t - delay) / duration;
}

for (const fill of ["none", "forwards", "backwards", "both"]) {
  const values = [0, 1000, 2000].map((t) => opacityAt(t, fill));
  console.log(fill.padEnd(9), "t=0:", values[0], " t=1000:", values[1], " t=2000:", values[2]);
}`,
      expectedOutput: `none      t=0: 0.4  t=1000: 0.5  t=2000: 0.4
forwards  t=0: 0.4  t=1000: 0.5  t=2000: 1
backwards t=0: 0  t=1000: 0.5  t=2000: 0.4
both      t=0: 0  t=1000: 0.5  t=2000: 1`,
      explanation: "With `none`, the element flashes its own style during the delay and snaps back afterwards. `backwards` covers the delay with the first keyframe (no flash of the final state before a staggered entrance), `forwards` keeps the last keyframe. `both` is usually what entrance animations want.",
    },
    {
      id: "staggered-entrance",
      title: "Real-world: a staggered, motion-safe list entrance",
      level: "real-world",
      language: "css",
      code: `@media (prefers-reduced-motion: no-preference) {
  .feed > li {
    animation: rise 400ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
    animation-delay: calc(var(--i, 0) * 60ms);   /* set style="--i: 0", "--i: 1"... in markup */
  }
}
@keyframes rise {
  from { opacity: 0; translate: 0 12px; }
}

/* Decorative loop: pause when not visible or when the user hovers */
.hero-blob { animation: float 6s ease-in-out infinite alternate; }
.hero-blob:hover, .hero:not(:hover) .hero-blob.is-offscreen { animation-play-state: paused; }
@keyframes float { to { translate: 0 -20px; rotate: 6deg; } }`,
      explanation: "Motion only exists when the user has not asked for less (opt-in pattern). `both` keeps items invisible during their stagger delay and visible afterwards. Only `opacity` and `translate` are animated, so the entrance is compositor-friendly. The `to`-only and `from`-only keyframes reuse the element's own style for the missing end.",
    },
  ],

  visualization: {
    id: "css-animation",
    caption: "In **keyframes** mode, set iterations to 2 or infinite and switch direction to `alternate` to see the ping-pong. Change fill-mode with a delay set: with `none` the box sits at its own style during the delay; with `backwards` it waits at the first keyframe. Compare `slide` (transform, composite-only) with presets that change other properties.",
  },

  internals: `### CSS animations are Web Animations

Every CSS animation and transition is a \`CSSAnimation\` / \`CSSTransition\` object in the **Web Animations** model, which you can inspect and control from JavaScript: \`el.getAnimations()\` returns them, and each has \`currentTime\`, \`playbackRate\`, \`pause()\`, \`play()\`, \`finish()\` and a \`finished\` promise. \`element.animate(keyframes, options)\` creates the same kind of animation without CSS. DevTools' Animations panel is a UI over this model.

### Timing model

For a time-based animation the engine computes: *active duration* = duration × iteration-count; *phase* from local time vs delay and active duration; *overall progress* = (local time − delay) / duration; *current iteration* = floor(overall progress) (with special handling at the exact end); *iteration progress* = the fractional part; *directed progress* flips it for reversed iterations; the timing function then gives the *transformed progress* used to pick and interpolate keyframes.

### The compositor thread

When an animation only touches transform, opacity or filter, the main thread sends the keyframes and timing to the **compositor**, which ticks it independently using the GPU. If the main thread then changes something that invalidates the layer (or the animation includes a non-compositable property), the animation falls back to the main thread. Chrome DevTools' Performance panel flags "non-composited animations" with the reason.

### Scroll timelines

A scroll-driven animation's "current time" is a percentage derived from the scroll offset, computed by the compositor during scrolling, which is why it stays in sync with the finger even when JavaScript is busy, something \`scroll\` event listeners could never guarantee.`,

  mistakes: [
    {
      title: "Animating layout properties",
      explanation: "Animating `left`, `top`, `width` or `height` re-runs layout and paint every frame and cannot be composited, which causes jank on slower devices.",
      wrong: { language: "css", code: `@keyframes slide { from { left: -300px; } to { left: 0; } }` },
      right: { language: "css", code: `@keyframes slide { from { translate: -100% 0; } to { translate: 0 0; } }` },
    },
    {
      title: "Entrance flashes its final state during the delay",
      explanation: "Without `backwards` (or `both`), a delayed fade-in shows the element at full opacity, then hides it when the animation starts.",
      wrong: { language: "css", code: `.item { animation: fade-in 300ms ease-out 200ms; }` },
      right: { language: "css", code: `.item { animation: fade-in 300ms ease-out 200ms both; }` },
    },
    {
      title: "Declaring animation-timeline before the shorthand",
      explanation: "The `animation` shorthand resets `animation-timeline` to `auto`, so a timeline declared earlier is lost.",
      wrong: { language: "css", code: `.bar { animation-timeline: scroll(); animation: grow linear both; }` },
      right: { language: "css", code: `.bar { animation: grow linear both; animation-timeline: scroll(); }` },
    },
    {
      title: "will-change on everything",
      explanation: "Promoting many elements to layers wastes GPU memory and can make things slower; it also creates stacking contexts that break z-index expectations.",
      wrong: { language: "css", code: `* { will-change: transform; }` },
      right: { language: "css", code: `.drawer.is-opening { will-change: translate; } /* only during the animation */` },
    },
    {
      title: "Ignoring reduced-motion preferences",
      explanation: "Large parallax, zooms and infinite loops can make some users physically unwell. Always provide a reduced-motion path.",
      wrong: { language: "css", code: `.hero { animation: zoom 20s linear infinite; }` },
      right: { language: "css", code: `@media (prefers-reduced-motion: no-preference) {\n  .hero { animation: zoom 20s linear infinite; }\n}` },
    },
  ],

  bestPractices: [
    "Animate `transform`/`translate`/`rotate`/`scale` and `opacity`; fake size and shadow changes with them where possible.",
    "Use `animation-fill-mode: both` for entrances with a delay.",
    "Gate large or looping motion behind `prefers-reduced-motion: no-preference`.",
    "Use `will-change` only for specific, imminent animations and remove it afterwards.",
    "Pause decorative infinite animations when off-screen or not needed (`animation-play-state: paused`).",
    "Use scroll-driven animations inside `@supports` and keep the page fully usable without them.",
    "Inspect animations with the DevTools Animations panel and check the Performance panel for non-composited animations.",
  ],

  interview: [
    {
      question: "When would you use a transition and when a keyframe animation?",
      answer: "Use a transition for a change between two states triggered by a style change (hover, class toggle, open/closed): it runs automatically in both directions. Use keyframes when you need more than two steps, looping, an animation that starts on its own without a state change, alternating direction, or a non-time timeline such as scroll position.",
      level: "beginner",
    },
    {
      question: "Why do transform and opacity animations stay smooth when the main thread is busy?",
      answer: "They do not affect layout or require repainting the element's pixels, so once the element is on its own compositor layer the compositor thread can update the layer's matrix or alpha on the GPU each frame, without waiting for the main thread. Animations of layout or paint properties must run style, layout and paint on the main thread every frame, so a long JavaScript task freezes them.",
      level: "intermediate",
    },
    {
      question: "An infinite `alternate` animation with `animation-fill-mode: forwards` is given an iteration count of 2 instead. Where does it end?",
      answer: "At the 0% keyframe. Iteration 1 plays forwards, iteration 2 plays backwards (alternate), and `forwards` keeps the final computed values, which at the end of a reversed iteration are those of the first keyframe.",
      level: "advanced",
    },
    {
      question: "How should a site respond to `prefers-reduced-motion: reduce`?",
      answer: "Remove or replace non-essential motion that can trigger vestibular discomfort: parallax, large translations, zooms, spins, auto-playing loops and smooth scrolling. Keep feedback that conveys meaning, using cross-fades or instant changes instead. Implement it with the media query in CSS, `matchMedia` for JS-driven animation, and test with the OS setting turned on.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "animation-progress",
      title: "Compute an animation's iteration progress",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`animationProgress(t, opts)\` that returns the **directed iteration progress** (a number from 0 to 1) of a CSS animation at local time \`t\` ms, or \`null\` if the animation has no effect at that moment.

\`opts\` = \`{ duration, delay, iterations, direction, fillMode }\` where \`iterations\` may be \`Infinity\`, \`direction\` is \`normal | reverse | alternate | alternate-reverse\`, and \`fillMode\` is \`none | forwards | backwards | both\`.

Rules:
- **Before** (t < delay): \`null\` unless fill is backwards/both; then the progress at the start of iteration 0.
- **Active** (delay ≤ t < delay + duration × iterations): iteration = floor(elapsed / duration), progress = (elapsed mod duration) / duration.
- **After**: \`null\` unless fill is forwards/both; then the iteration is \`iterations − 1\` and progress is 1 (assume a whole number of iterations).
- Direction: \`reverse\` → 1 − p; \`alternate\` → reverse odd iterations (0-based); \`alternate-reverse\` → reverse even ones.`,
      requirements: ["Handle the three phases", "Apply fill-mode", "Apply all four directions", "Support Infinity iterations"],
      input: `animationProgress(1250, { duration: 1000, delay: 0, iterations: 2, direction: "alternate", fillMode: "none" })`,
      expectedOutput: `0.75`,
      starter: `function animationProgress(t, opts) {
  return (t % opts.duration) / opts.duration;
}
`,
      hints: [
        "Compute the phase first; write a helper `directed(iteration, p)` for the direction rules.",
        "For the before phase use iteration 0 and p = 0; for the after phase use iteration `iterations - 1` and p = 1.",
        "`alternate`: reversed when `iteration % 2 === 1`; `alternate-reverse`: reversed when `iteration % 2 === 0`.",
      ],
      tests: [
        { description: "active, normal", call: `animationProgress(500, { duration: 1000, delay: 0, iterations: 1, direction: "normal", fillMode: "none" })`, expected: 0.5 },
        { description: "before the delay with no fill has no effect", call: `animationProgress(100, { duration: 1000, delay: 200, iterations: 1, direction: "normal", fillMode: "none" })`, expected: null },
        { description: "backwards fill with reverse direction shows the end keyframe", call: `animationProgress(100, { duration: 1000, delay: 200, iterations: 1, direction: "reverse", fillMode: "backwards" })`, expected: 1 },
        { description: "second iteration of alternate runs backwards", call: `animationProgress(1250, { duration: 1000, delay: 0, iterations: 2, direction: "alternate", fillMode: "none" })`, expected: 0.75 },
        { description: "after the end with no fill has no effect", call: `animationProgress(3000, { duration: 1000, delay: 0, iterations: 2, direction: "normal", fillMode: "none" })`, expected: null },
        { description: "forwards fill after 2 alternate iterations ends at 0", call: `animationProgress(5000, { duration: 1000, delay: 0, iterations: 2, direction: "alternate", fillMode: "forwards" })`, expected: 0, hidden: true },
        { description: "infinite iterations stay active", call: `animationProgress(10250, { duration: 1000, delay: 0, iterations: Infinity, direction: "normal", fillMode: "none" })`, expected: 0.25, hidden: true },
        { description: "alternate-reverse first iteration runs backwards", call: `animationProgress(700, { duration: 1000, delay: 500, iterations: 3, direction: "alternate-reverse", fillMode: "both" })`, expected: 0.8, hidden: true },
      ],
      solution: `function animationProgress(t, opts) {
  const { duration, delay, iterations, direction, fillMode } = opts;
  const directed = (iteration, p) => {
    let reversed = false;
    if (direction === "reverse") reversed = true;
    else if (direction === "alternate") reversed = iteration % 2 === 1;
    else if (direction === "alternate-reverse") reversed = iteration % 2 === 0;
    return reversed ? 1 - p : p;
  };
  const activeEnd = delay + duration * iterations;

  if (t < delay) {
    return fillMode === "backwards" || fillMode === "both" ? directed(0, 0) : null;
  }
  if (t >= activeEnd) {
    return fillMode === "forwards" || fillMode === "both" ? directed(iterations - 1, 1) : null;
  }
  const elapsed = t - delay;
  const iteration = Math.floor(elapsed / duration);
  return directed(iteration, (elapsed % duration) / duration);
}`,
      explanation: "This is a simplified version of the Web Animations timing model that CSS animations use. The phase decides whether the animation has any effect; fill-mode extends the effect into the before/after phases; the current iteration decides the direction. Note how `alternate` with two iterations and `forwards` ends at progress 0, i.e. the first keyframe.",
    },
    {
      kind: "self-check",
      id: "skeleton-loader",
      title: "Build a performant, motion-safe skeleton loader",
      difficulty: "medium",
      language: "css",
      prompt: "Write CSS for `.skeleton` placeholder blocks with a shimmer that sweeps left to right every 1.5s. The shimmer must animate only compositor-friendly properties, pause entirely for users who prefer reduced motion (show a static grey block), and the blocks must not cause layout shift when real content replaces them.",
      requirements: ["Compositor-only animation", "Infinite loop with linear timing", "Reduced-motion fallback", "Fixed dimensions to avoid layout shift"],
      hints: [
        "Put the gradient highlight on a `::after` pseudo-element and move it with `translate`.",
        "The parent needs `overflow: hidden` and `position: relative`; give it an explicit height or aspect-ratio.",
      ],
      checklist: [
        "`.skeleton` has `position: relative`, `overflow: hidden`, a background colour and explicit size (height or aspect-ratio)",
        "`.skeleton::after` has `content: \"\"`, covers the block (`inset: 0`) and a translucent linear-gradient",
        "The `@keyframes` animate only `translate` or `transform` (from -100% to 100%)",
        "The animation uses `linear` timing and `infinite` iterations",
        "Under `prefers-reduced-motion: reduce` the animation is removed (`animation: none`) or the motion is only applied under `no-preference`",
      ],
      solution: `.skeleton {
  position: relative;
  overflow: hidden;
  height: 1rem;
  border-radius: 4px;
  background: #e2e8f0;
}
.skeleton::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.6), transparent);
  translate: -100% 0;
}
@media (prefers-reduced-motion: no-preference) {
  .skeleton::after { animation: shimmer 1.5s linear infinite; }
}
@keyframes shimmer {
  to { translate: 100% 0; }
}`,
      explanation: "Moving a pre-painted gradient layer with `translate` is composite-only, unlike animating `background-position`, which repaints every frame. Motion is opt-in, so reduced-motion users get a static grey block. Explicit heights keep the layout stable when content arrives.",
    },
  ],

  quiz: [
    {
      id: "q-fill-both",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A delayed fade-in (`opacity` 0 → 1, 300ms delay) briefly shows the element fully visible before it fades in. What fixes it?",
      options: ["`animation-fill-mode: forwards`", "`animation-fill-mode: backwards`", "`animation-direction: reverse`", "`animation-play-state: paused`"],
      answer: 1,
      optionNotes: ["forwards affects the end, not the delay.", null, "That would fade out instead.", "That would stop it entirely."],
      explanation: "`backwards` (or `both`) applies the first keyframe during the delay.",
    },
    {
      id: "q-composite",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which properties can usually be animated on the compositor without layout or paint? (Select all that apply)",
      options: ["opacity", "width", "transform", "box-shadow"],
      answers: [0, 2],
      optionNotes: [null, "Triggers layout.", null, "Triggers paint every frame."],
      explanation: "Transform (and the individual transform properties) and opacity are the classic compositor-only properties.",
    },
    {
      id: "q-alternate-end",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`animation: move 1s linear 2 alternate forwards` where `move` goes from `translate: 0` to `translate: 100px`. Where is the element after 3 seconds?",
      options: ["0px", "100px", "50px", "Back to its own style"],
      answer: 0,
      explanation: "Iteration 1 runs 0 → 100px, iteration 2 runs back 100 → 0px; `forwards` holds the final value, 0px.",
    },
    {
      id: "q-timeline-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`.bar { animation-timeline: scroll(); animation: grow linear both; }` runs on time instead of scroll. Why?",
      options: ["scroll() needs a container name", "The animation shorthand resets animation-timeline to auto", "linear is not allowed", "Scroll timelines require JavaScript"],
      answer: 1,
      explanation: "`animation-timeline` is reset by the `animation` shorthand, so declare it after the shorthand.",
    },
    {
      id: "q-reduced",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the media query that targets users who asked the OS to minimise animation: `@media (prefers-reduced-motion: ____)`",
      accepted: ["reduce"],
      explanation: "The values are `reduce` and `no-preference`.",
    },
    {
      id: "q-segment-easing",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`animation-timing-function: ease` on a 4-keyframe animation eases once across the whole animation.",
      answer: false,
      explanation: "The timing function applies to each segment between keyframes, so the element eases in and out around every keyframe.",
    },
  ],

  recap: [
    "`@keyframes` defines the steps; `animation-*` longhands set duration, easing, delay, count, direction, fill, play state, composition and timeline.",
    "Timing functions apply per keyframe segment; a keyframe can override the easing for its segment.",
    "fill-mode `backwards` covers the delay, `forwards` holds the end, `both` does both; alternate reverses odd iterations.",
    "Animate transform and opacity for compositor-driven, jank-free motion; layout properties are the most expensive.",
    "`will-change` is a targeted, temporary hint, not a blanket optimisation.",
    "Respect `prefers-reduced-motion`; use scroll-driven animations and view transitions as progressive enhancements.",
  ],

  flashcards: [
    { id: "fc-fill", kind: "definition", front: "What does `animation-fill-mode: both` do?", back: "Applies the first keyframe during the delay and keeps the last keyframe after the animation ends." },
    { id: "fc-cheap", kind: "concept", front: "Which properties are cheapest to animate?", back: "`transform` (and translate/rotate/scale) and `opacity`: composite-only." },
    { id: "fc-timeline", kind: "syntax", front: "Animate an element as it scrolls into view?", back: "`animation: fade linear both; animation-timeline: view();` (timeline after the shorthand)." },
    { id: "fc-willchange", kind: "mistake", front: "Why not put `will-change: transform` on every element?", back: "Each layer costs GPU memory, and it creates stacking contexts and containing blocks." },
    { id: "fc-js", kind: "concept", front: "How do you control a running CSS animation from JavaScript?", back: "`el.getAnimations()` returns CSSAnimation objects with pause(), play(), currentTime and a finished promise." },
  ],

  references: [
    { label: "MDN: Using CSS animations", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_animations/Using_CSS_animations" },
    { label: "MDN: prefers-reduced-motion", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion" },
    { label: "MDN: Scroll-driven animations", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_scroll-driven_animations" },
    { label: "MDN: View Transition API", url: "https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API" },
    { label: "web.dev: Animations and performance", url: "https://web.dev/articles/animations-and-performance" },
    { label: "W3C: CSS Animations Level 1", url: "https://www.w3.org/TR/css-animations-1/" },
  ],
};

export default lesson;
