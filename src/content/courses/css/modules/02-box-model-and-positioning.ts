import type { Module } from "@/types/content";
import theBoxModel from "../lessons/box-model-and-positioning/the-box-model";
import displayAndFormattingContexts from "../lessons/box-model-and-positioning/display-and-formatting-contexts";
import positioning from "../lessons/box-model-and-positioning/positioning";
import stackingContextAndOverflow from "../lessons/box-model-and-positioning/stacking-context-and-overflow";

const boxModelAndPositioning: Module = {
  slug: "box-model-and-positioning",
  title: "Box Model, Display and Positioning",
  level: "beginner",
  introduction: `Before Flexbox and Grid, every layout question starts with boxes. This module explains how each element becomes a box with content, padding, border and margin; how \`display\` decides whether that box flows like a paragraph or like a word; how positioning lifts boxes out of normal flow for badges, overlays and sticky headers; and how the browser decides which overlapping box paints on top and what happens when content does not fit. These rules sit underneath every layout system you will meet later in the course.`,
  objectives: [
    "Predict rendered sizes with box-sizing, margin collapsing and percentage resolution",
    "Choose display values deliberately and use block formatting contexts to contain floats and margins",
    "Position elements with relative, absolute, fixed and sticky against the correct containing block",
    "Debug z-index problems through stacking contexts and control overflow without breaking sticky UI",
  ],
  lessons: [theBoxModel, displayAndFormattingContexts, positioning, stackingContextAndOverflow],
  quiz: [
    {
      id: "m2-border-box",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With `box-sizing: border-box`, `width: 300px; padding: 20px; border: 2px solid` gives a content width of…",
      options: ["300px", "256px", "344px", "260px"],
      answer: 1,
      optionNotes: ["That is the border-box width.", null, "That would be the content-box border box.", "This forgets the border."],
      explanation: "300 − 2×20 − 2×2 = 256px of content; the outer size stays 300px.",
    },
    {
      id: "m2-collapse-flex",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Vertical margins between items in a `display: flex; flex-direction: column` container collapse just like in normal block flow.",
      answer: false,
      explanation: "Margin collapsing only happens in block layout. Flex and grid items never collapse their margins.",
    },
    {
      id: "m2-inline-block",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "You need a link that sits inside a sentence but has a fixed width and vertical padding that pushes surrounding lines apart. Which display value?",
      options: ["inline", "block", "inline-block", "contents"],
      answer: 2,
      optionNotes: ["Inline boxes ignore width and their vertical padding does not affect line layout.", "Block would break the sentence onto its own line.", null, "contents removes the element's own box."],
      explanation: "`inline-block` (inline flow-root) stays in the line but behaves like a sized box.",
    },
    {
      id: "m2-absolute-cb",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A close button with `position: absolute; top: 8px; right: 8px` appears at the top-right of the page instead of its modal. What is missing?",
      options: ["`z-index` on the button", "`position: relative` (or another positioned value) on the modal", "`display: block` on the button", "`overflow: hidden` on the modal"],
      answer: 1,
      explanation: "Absolute boxes are placed against the nearest positioned ancestor; without one they use the initial containing block.",
    },
    {
      id: "m2-stacking",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which declarations create a stacking context on their own? (Select all that apply)",
      options: ["`opacity: 0.5`", "`position: relative`", "`isolation: isolate`", "`transform: translateZ(0)`", "`margin: auto`"],
      answers: [0, 2, 3],
      optionNotes: [null, "Relative positioning needs a non-auto z-index to form a context.", null, null, "Margins never affect stacking."],
      explanation: "Opacity below 1, isolation and any transform create a stacking context. Relative positioning alone does not.",
    },
    {
      id: "m2-sticky-overflow",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A sticky table header stopped working after a teammate added `overflow-x: hidden` to the page wrapper to fix horizontal scrolling. What is the best fix?",
      options: ["Use `position: fixed` for the header", "Change the wrapper to `overflow-x: clip` (and fix the element that overflowed)", "Add `z-index: 9999` to the header", "Set `overflow: visible` on the table"],
      answer: 1,
      explanation: "`overflow-x: hidden` makes the wrapper a scroll container (and forces `overflow-y` to auto), capturing the sticky header. `clip` clips without creating a scroll container. The real cause of the overflow should also be fixed.",
    },
  ],
  assignment: {
    title: "Build a dashboard shell with overlays",
    brief: "Build a responsive dashboard page in plain HTML and CSS: a sticky top bar, a sidebar whose navigation scrolls independently with sticky group headings, a main area of cards (each with a corner badge and an actions dropdown), a toast in the bottom-right corner and a modal dialog. Use normal flow plus positioning only (Flexbox/Grid allowed only for the outer page columns).",
    requirements: [
      "Global `box-sizing: border-box` reset and no horizontal scrollbar at 320px width",
      "Card badges and dropdowns use absolute positioning against the card, not the page",
      "Top bar and sidebar group headings use `position: sticky`; anchor links are not hidden under the top bar",
      "A documented z-index scale in custom properties; components with internal layers use `isolation: isolate`",
      "The modal uses `<dialog>` with `showModal()`; long card titles truncate with an ellipsis",
    ],
    acceptanceCriteria: [
      "An open card dropdown appears above neighbouring cards and is not clipped",
      "Sidebar headings stick while the sidebar scrolls, and the page header sticks while the page scrolls",
      "No element uses a z-index outside the documented scale, and none uses `!important`",
      "DevTools shows no element wider than the viewport at 320px, 768px and 1280px",
    ],
    stretchGoals: [
      "Replace the dropdowns with the Popover API so they render in the top layer",
      "Add `scrollbar-gutter: stable` and `overscroll-behavior: contain` to the sidebar and verify no layout shift",
    ],
  },
  summary: [
    "Boxes are content + padding + border + margin; `border-box` makes declared sizes match rendered sizes.",
    "Vertical margins collapse in block flow; flex, grid and `flow-root` contexts prevent it.",
    "`display` has an outer type (block/inline) and an inner type (flow, flow-root, flex, grid); none, contents and visibility hide in different ways.",
    "relative shifts, absolute and fixed leave flow and use a containing block, sticky clamps within its scroll container.",
    "z-index only works inside a stacking context; overflow values other than visible and clip create scroll containers.",
  ],
};

export default boxModelAndPositioning;
