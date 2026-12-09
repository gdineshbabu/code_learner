import type { Module } from "@/types/content";
import flexContainerAndAxes from "../lessons/flexbox/flex-container-and-axes";
import flexItemSizing from "../lessons/flexbox/flex-item-sizing";
import flexboxPatterns from "../lessons/flexbox/flexbox-patterns";

const flexbox: Module = {
  slug: "flexbox",
  title: "Flexbox",
  level: "beginner",
  introduction: `Flexbox is the everyday tool for laying out the inside of components: toolbars, nav bars, form rows, cards and centred content. This module starts with the container (axes, direction, wrapping, alignment and gaps), then opens up the sizing algorithm (grow, shrink, basis and the automatic minimum size that causes most overflow bugs), and finishes with a catalogue of production patterns and a clear rule for when to reach for Grid instead. It builds on the box model and display types from the previous module.`,
  objectives: [
    "Create flex containers and reason about main and cross axes in any direction",
    "Align and distribute items with justify-content, align-items, align-content, gap and auto margins",
    "Predict item sizes from flex-grow, flex-shrink and flex-basis, and fix min-width: auto overflow",
    "Build centring, nav bar, media object, sticky footer, equal-height card and wrapping-row patterns",
    "Choose between Flexbox and Grid and keep visual order accessible",
  ],
  lessons: [flexContainerAndAxes, flexItemSizing, flexboxPatterns],
  quiz: [
    {
      id: "m3-axis",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In a `flex-direction: column` container, `align-items: center` centres items…",
      options: ["vertically", "horizontally", "in both directions", "not at all"],
      answer: 1,
      explanation: "`align-items` works on the cross axis, which is horizontal for a column.",
    },
    {
      id: "m3-grow-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A 700px row (no gap) has three items with `flex: 1 1 100px`, `flex: 3 1 100px` and `flex: none; width: 100px`. How wide is the second item?",
      options: ["200px", "300px", "400px", "500px"],
      answer: 2,
      optionNotes: ["That would ignore the 100px basis.", "That is only its share of the free space.", null, "The inflexible third item does not give its space away."],
      explanation: "Free space is 700 − 300 = 400px, shared only by the growing items in a 1:3 ratio: 100px and 300px. The second item is 100 + 300 = 400px; the `flex: none` item stays 100px.",
    },
    {
      id: "m3-min-width",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A `<pre>` code block inside `.content { flex: 1 }` makes the whole page scroll horizontally. Which single declaration on `.content` fixes it?",
      options: ["`flex-shrink: 10`", "`min-width: 0`", "`flex-basis: 0`", "`width: 100%`"],
      answer: 1,
      optionNotes: ["The item already may shrink; its automatic minimum stops it.", null, "`flex: 1` already sets a 0% basis.", "Width does not change the content-based minimum."],
      explanation: "Flex items default to `min-width: auto`, i.e. their content's min-content width. `min-width: 0` lets the item shrink, and the `<pre>` can scroll inside it.",
    },
    {
      id: "m3-flex-shorthand",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about the `flex` shorthand are true? (Select all that apply)",
      options: ["`flex: 1` sets `flex-basis` to 0%", "`flex: none` equals `0 0 auto`", "`flex: auto` equals `1 1 0%`", "The initial value is `0 1 auto`"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "`flex: auto` is `1 1 auto`.", null],
      explanation: "Know the four common values: initial (0 1 auto), auto (1 1 auto), none (0 0 auto) and a single number n (n 1 0%).",
    },
    {
      id: "m3-gallery",
      format: "boolean",
      category: "scenario",
      difficulty: "easy",
      prompt: "For a card gallery whose last row must stay aligned with the columns above, Grid is a better fit than wrapping Flexbox.",
      answer: true,
      explanation: "Wrapped flex lines are laid out independently; Grid keeps columns aligned across rows.",
    },
    {
      id: "m3-push",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the declaration that pushes `.logout` to the far end of a flex row (logical property, value only): `.logout { margin-inline-start: ___; }`",
      accepted: ["auto"],
      explanation: "An auto margin absorbs all positive free space on that side.",
    },
  ],
  assignment: {
    title: "Build a responsive dashboard header and card row with Flexbox only",
    brief: "Create a single HTML page (with a stylesheet) for an analytics dashboard: a header with logo, title, a search field that takes the remaining space and an avatar menu at the end; a wrapping row of filter chips; a row of KPI cards with values, trend labels and 'View report' links aligned at the bottom; and a status footer that stays at the bottom of the viewport. Use only Flexbox for layout.",
    requirements: [
      "The page body is a column flex container with a sticky footer (`min-height: 100dvh`, `main { flex: 1 }`)",
      "The header uses fixed (`flex: none`) and flexible (`flex: 1 1 <length>`) items, `gap`, wrapping, and an auto margin for the avatar",
      "The page title truncates with an ellipsis instead of overflowing (requires `min-width: 0`)",
      "KPI cards wrap at a preferred width, are equal height within each line, and pin their links to the bottom",
      "No media queries, no `order`, no `row-reverse`/`column-reverse`",
    ],
    acceptanceCriteria: [
      "No horizontal scrollbar at 320px, 768px or 1440px viewport widths",
      "With a 60-character page title, the title shows an ellipsis and the avatar remains visible",
      "With one card's description three times longer than the others, all 'View report' links in that line align horizontally",
      "Tab order through the header and cards matches the visual order",
      "The footer is at the viewport bottom when main content is short and after the content when it is long",
    ],
    stretchGoals: [
      "Add a collapsible sidebar using `flex-basis` transitions and explain any layout cost",
      "Rebuild the KPI row with Grid and write three sentences comparing the two behaviours on the last row",
    ],
  },
  summary: [
    "A flex container lays out its direct children along a main axis set by `flex-direction`; the cross axis is perpendicular, and both follow the writing mode.",
    "`justify-content` distributes main-axis free space, `align-items`/`align-self` align items across a line, `align-content` distributes wrapped lines, and `gap` spaces items.",
    "Item sizes start from `flex-basis`; positive free space is shared by `flex-grow`, negative by `flex-shrink × basis`, clamped by min/max sizes.",
    "Flex items default to a content-based `min-width: auto`; `min-width: 0` is the fix for overflow and broken ellipses.",
    "Auto margins, `flex: none`, `flex: 1` and wrapping rows build most real component layouts; Grid is better for aligned two-dimensional layouts.",
    "`order` and reversed directions change only visual order; keep DOM order meaningful for accessibility.",
  ],
};

export default flexbox;
