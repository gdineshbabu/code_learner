import type { Module } from "@/types/content";
import gridTracksAndPlacement from "../lessons/grid/grid-tracks-and-placement";
import implicitGridAndAutoPlacement from "../lessons/grid/implicit-grid-and-auto-placement";
import subgridAndLayoutPatterns from "../lessons/grid/subgrid-and-layout-patterns";

const grid: Module = {
  slug: "grid",
  title: "CSS Grid Layout",
  level: "intermediate",
  introduction: `Grid is CSS's two-dimensional layout system: you describe rows and columns on a container and place items into them by line, span or name. This module starts with explicit tracks, the \`fr\` unit and \`grid-template-areas\`, moves on to the implicit grid, auto-placement, \`auto-fill\`/\`auto-fit\` and content-based track sizes, and finishes with subgrid, overlapping items, choosing between Grid and Flexbox, and the experimental masonry layout. It builds on the Flexbox module and the box model.`,
  objectives: [
    "Build explicit grids with fixed, flexible (fr) and minmax() tracks, gaps, line placement and template areas",
    "Predict implicit tracks and auto-placement, including dense packing and auto-fill vs auto-fit",
    "Size tracks from content with min-content, max-content and fit-content(), and align items and tracks",
    "Align nested content across siblings with subgrid and overlap items without absolute positioning",
    "Choose Grid or Flexbox for a component and enhance progressively with @supports",
  ],
  lessons: [gridTracksAndPlacement, implicitGridAndAutoPlacement, subgridAndLayoutPatterns],
  quiz: [
    {
      id: "m4-fr",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A 900px container has `grid-template-columns: 1fr 2fr 100px` and `column-gap: 20px`. How wide is the 2fr column?",
      options: ["400px", "506.67px", "520px", "533.33px"],
      answer: 1,
      optionNotes: ["That is half of the 800px left after the fixed column, ignoring gaps and fr ratios.", null, "That subtracts only one gap.", "That ignores both gaps."],
      explanation: "Free space = 900 − 100 − 2 × 20 = 760px; 1fr = 760 / 3 ≈ 253.33px, so 2fr ≈ 506.67px.",
    },
    {
      id: "m4-full-width",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the value that makes an item span every explicit column regardless of how many there are: `grid-column: 1 / ___;`",
      accepted: ["-1"],
      explanation: "`-1` is the last line of the explicit grid.",
    },
    {
      id: "m4-autofit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Search results use `repeat(auto-fit, minmax(16rem, 1fr))`. When there is only one result it stretches across the page. What is the fix?",
      options: ["Switch to auto-fill", "Add grid-auto-flow: dense", "Use grid-auto-rows: 16rem", "Remove the gap"],
      answer: 0,
      explanation: "auto-fill keeps empty tracks, so a single card keeps its track width.",
    },
    {
      id: "m4-equal",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Columns declared as `repeat(3, 1fr)` are unequal because one contains a long URL. Which change makes them equal?",
      options: ["`repeat(3, 33%)`", "`repeat(3, minmax(0, 1fr))`", "`repeat(3, auto)`", "`repeat(3, max-content)`"],
      answer: 1,
      optionNotes: ["Percentages plus gaps overflow and the URL still overflows.", null, "auto sizes to content, making it worse.", "max-content makes the URL column even wider."],
      explanation: "`1fr` has an automatic content minimum; `minmax(0, 1fr)` removes it.",
    },
    {
      id: "m4-subgrid",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `grid-template-rows: subgrid`, a card's footer can align with the footers of sibling cards in the same row of the parent grid.",
      answer: true,
      explanation: "Subgrid shares the parent's row tracks, so the tallest section in each row sets the size for every card.",
    },
    {
      id: "m4-dense",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the main risk of `grid-auto-flow: row dense`?",
      options: ["It disables gaps", "Visual order no longer matches DOM and keyboard order", "It only works with fixed tracks", "Items cannot span"],
      answer: 1,
      explanation: "Dense packing moves later items into earlier holes visually, but focus order and screen readers follow the DOM.",
    },
  ],
  assignment: {
    title: "Responsive news front page with Grid",
    brief: "Build the front page of a fictional news site using semantic HTML (header, nav, main, article, aside, footer) and CSS Grid as the primary layout tool. The page has a lead story, a grid of secondary stories, an opinion sidebar and a photo strip. It must work from 320px to 1600px without horizontal scrolling.",
    requirements: [
      "Use `grid-template-areas` for the page shell and redefine the areas for at least two breakpoints (media or container queries)",
      "Lay out secondary stories with `repeat(auto-fill, minmax(min(<size>, 100%), 1fr))` and no media query",
      "Align each story card's image, headline, summary and byline across cards with `grid-template-rows: subgrid`",
      "Overlay the lead story's headline on its image using same-cell placement, not `position: absolute`",
      "Use Flexbox for at least one one-dimensional component (nav or tag list) and justify the choice in a short comment",
    ],
    acceptanceCriteria: [
      "No horizontal scrollbar at 320px, 768px, 1280px and 1600px",
      "Card bylines are vertically aligned across every row of cards at desktop width",
      "DOM order equals visual reading order (no `order` or `dense` used on content), verified by tabbing through the page",
      "DevTools grid overlay shows named areas matching the template at each breakpoint",
      "The lead headline remains fully visible when its text is doubled in length",
    ],
    stretchGoals: [
      "Add an experimental masonry photo wall behind `@supports (display: grid-lanes)` with a normal grid fallback",
      "Implement a full-bleed article template using named lines (`full` and `content`)",
    ],
  },
  summary: [
    "Grid is two-dimensional: define tracks on the container, place items by lines, spans, names or areas.",
    "`fr` divides free space after fixed tracks and gaps; `minmax(0, 1fr)` gives truly equal columns.",
    "Implicit tracks, `grid-auto-*` and `repeat(auto-fill | auto-fit, minmax())` handle unknown amounts of content.",
    "Alignment: justify = inline axis, align = block axis; *-items/*-self move items, *-content moves tracks.",
    "Subgrid aligns nested content across siblings; same-cell placement overlaps items while keeping them in flow.",
    "Use Grid for layout-first 2D structures, Flexbox for content-first 1D groups, and `@supports` for experimental features like masonry.",
  ],
};

export default grid;
