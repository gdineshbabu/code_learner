import type { Module } from "@/types/content";
import cssTransforms from "../lessons/transforms-and-animation/css-transforms";
import cssTransitions from "../lessons/transforms-and-animation/css-transitions";
import keyframeAnimations from "../lessons/transforms-and-animation/keyframe-animations";

const transformsAndAnimation: Module = {
  slug: "transforms-and-animation",
  title: "Transforms, Transitions and Animations",
  level: "intermediate",
  introduction: `Motion makes interfaces understandable: it shows where something came from, what changed and what is interactive. This module starts with **transforms**, which move, rotate, scale and skew boxes without touching layout, then uses them in **transitions** between two states (with modern easing, \`@starting-style\` and \`allow-discrete\` for entry and exit), and finally in **keyframe animations** with full control over timing, direction and fill. Throughout, you will learn why transform and opacity are cheap to animate, how the compositor keeps them smooth, and how to respect users who prefer reduced motion.`,
  objectives: [
    "Apply 2D and 3D transforms and predict the effect of function order and transform-origin",
    "Write transitions with appropriate easing, including entry/exit animations for elements that toggle display",
    "Build keyframe animations and reason about delay, fill-mode, iterations and direction",
    "Choose compositor-friendly properties, use will-change correctly and honour prefers-reduced-motion",
    "Recognise when scroll-driven animations and view transitions are the right tool",
  ],
  lessons: [cssTransforms, cssTransitions, keyframeAnimations],
  quiz: [
    {
      id: "m7-layout",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "An element is moved 40px right with `translate: 40px 0`. What happens to the elements after it in the flow?",
      options: ["They move 40px right too", "They stay where they were", "They move into the space it vacated", "They wrap to a new line"],
      answer: 1,
      optionNotes: ["Transforms never affect other elements' layout.", null, "The element still occupies its original layout space.", null],
      explanation: "Transforms are applied after layout. The element keeps its original slot; only its painted position changes.",
    },
    {
      id: "m7-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A box at the origin has `transform: rotate(90deg) translate(50px)`. Where does it end up?",
      options: ["50px to the right", "50px down", "50px up", "At the origin, rotated"],
      answer: 1,
      explanation: "Applied right to left: translate 50px along x, then rotate the result 90° clockwise around the origin, which sends it 50px down (y points down).",
    },
    {
      id: "m7-transition-vs-animation",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You need a notification badge to pulse three times when it first appears, with no user interaction. Which tool fits best?",
      options: ["A transition on scale", "A keyframe animation with `animation-iteration-count: 3`", "`will-change: transform`", "A transform-origin change"],
      answer: 1,
      explanation: "Transitions need a state change and only go A → B. Keyframe animations start on their own, can have several steps, and can repeat a fixed number of times.",
    },
    {
      id: "m7-perf",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which changes improve the smoothness of a sliding drawer animation? (Select all that apply)",
      options: ["Animate `translate` instead of `left`", "Use `transition: all`", "Animate `opacity` instead of `visibility` + `height`", "Add `will-change: transform` to every element on the page"],
      answers: [0, 2],
      optionNotes: [null, "Animates unintended properties and checks every property on each change.", null, "Too many layers waste GPU memory."],
      explanation: "Transform and opacity skip layout and can run on the compositor. Blanket `will-change` and `transition: all` work against performance.",
    },
    {
      id: "m7-exit",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A popover fades in correctly but disappears instantly when closed. Its CSS has `transition: opacity 200ms` and `@starting-style`. What is missing?",
      options: ["`animation-fill-mode: forwards`", "Transitioning `display` and `overlay` with `allow-discrete`", "A longer duration", "`transform-style: preserve-3d`"],
      answer: 1,
      explanation: "On close, `display` flips to `none` immediately and the popover leaves the top layer. Transitioning `display` and `overlay` with `allow-discrete` keeps it rendered and on top until the fade-out finishes.",
    },
    {
      id: "m7-reduced",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Respecting `prefers-reduced-motion: reduce` means removing every transition, including colour fades on buttons.",
      answer: false,
      explanation: "The goal is to remove vestibular triggers (large movement, zoom, parallax, spinning, auto-playing loops). Subtle fades and colour changes are generally fine and still communicate state.",
    },
  ],
  assignment: {
    title: "Motion system for a product page",
    brief: "Add a coherent, performant and accessible motion layer to a product page that has a header, a grid of product cards, a filter drawer, a modal dialog and a toast notification. Define shared duration and easing tokens as custom properties and use them everywhere.",
    requirements: [
      "Define duration and easing tokens (e.g. `--dur-fast`, `--dur-base`, `--ease-out`, `--ease-in`) and use them in every transition and animation",
      "Cards lift on hover/focus-visible using `translate` and a shadow, without affecting layout",
      "The filter drawer slides in and out using `translate` only; the dialog and toast animate both entry and exit using `@starting-style` and `allow-discrete` (no JavaScript timers)",
      "Product cards enter with a staggered keyframe animation using `animation-fill-mode: both`",
      "All large or looping motion is disabled or replaced with fades under `prefers-reduced-motion: reduce`",
    ],
    acceptanceCriteria: [
      "The DevTools Performance panel shows no layout or non-composited animation warnings for the drawer, card hover and stagger animations",
      "Closing the dialog and toast visibly animates out before they disappear",
      "With the OS reduce-motion setting on, no element moves more than a few pixels and nothing loops",
      "No `transition: all`, and no animation of `top`, `left`, `width`, `height` or `margin`",
    ],
    stretchGoals: [
      "Add a reading progress bar driven by `animation-timeline: scroll()` inside `@supports`",
      "Use a same-document view transition to morph a card into the product detail view",
      "Replace the hover easing with a `linear()` spring curve",
    ],
  },
  summary: [
    "Transforms change how a box is painted, not its layout; the function list applies right to left and pivots around transform-origin.",
    "The individual `translate`, `rotate` and `scale` properties compose independently and avoid overwriting each other.",
    "Transitions interpolate between two computed values; easing (cubic-bezier, steps, linear) shapes the progress.",
    "`@starting-style` and `transition-behavior: allow-discrete` enable pure-CSS entry and exit animations.",
    "Keyframe animations add multiple steps, looping, direction and fill-mode, and can be driven by scroll timelines.",
    "Animate transform and opacity for compositor-driven smoothness, use will-change sparingly, and always respect prefers-reduced-motion.",
  ],
};

export default transformsAndAnimation;
