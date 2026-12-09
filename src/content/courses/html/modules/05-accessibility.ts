import type { Module } from "@/types/content";
import accessibilityFundamentals from "../lessons/accessibility/accessibility-fundamentals";
import aria from "../lessons/accessibility/aria";

const accessibility: Module = {
  slug: "accessibility",
  title: "Accessibility and ARIA",
  level: "intermediate",
  introduction: `Accessibility is not a feature added at the end; it is the result of the semantic choices made throughout the previous modules. This module explains who accessibility serves and what WCAG 2.2 requires, how browsers expose pages through the accessibility tree, how to make everything keyboard-operable and readable, and finally how to use WAI-ARIA responsibly for the widgets HTML does not provide.`,
  objectives: [
    "Explain WCAG 2.2's principles, levels and the most common AA success criteria",
    "Inspect and reason about the accessibility tree: role, name, state, value",
    "Build keyboard-operable interfaces with visible focus and sound focus management",
    "Apply ARIA roles, states and live regions only where native HTML falls short",
    "Compute contrast ratios and accessible names programmatically",
  ],
  lessons: [accessibilityFundamentals, aria],
  quiz: [
    {
      id: "m5-native",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You need a control that toggles a settings panel. Which approach is best?",
      options: ["`<div role=\"button\" tabindex=\"0\">` with click and key handlers", "`<button type=\"button\" aria-expanded=\"false\" aria-controls=\"panel\">`", "`<span onclick>` with an underline", "`<a href=\"#\">` with a click handler"],
      answer: 1,
      optionNotes: ["Works if fully implemented, but reimplements what button gives for free.", null, "Not focusable or announced as interactive.", "Links navigate; using them as buttons confuses expectations and adds # to history."],
      explanation: "A native button provides focus, keyboard activation and the button role; `aria-expanded` adds the missing state.",
    },
    {
      id: "m5-tree",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these remove an element from the accessibility tree? (Select all that apply)",
      options: ["`display: none`", "`aria-hidden=\"true\"`", "`opacity: 0`", "the `hidden` attribute"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Transparent content is still in the accessibility tree and still announced.", null],
      explanation: "`display:none`, `hidden` and `aria-hidden` remove content; `opacity: 0` only makes it invisible.",
    },
    {
      id: "m5-contrast",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A contrast ratio of 4.48:1 for 16px body text passes WCAG AA.",
      answer: false,
      explanation: "AA requires at least 4.5:1 for normal text. Thresholds are not rounded.",
    },
    {
      id: "m5-label-in-name",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A voice control user says \"click Subscribe\" but nothing happens. Which markup explains it?",
      options: ["`<button>Subscribe</button>`", "`<button aria-label=\"Join newsletter\">Subscribe</button>`", "`<button aria-describedby=\"hint\">Subscribe</button>`", "`<input type=\"submit\" value=\"Subscribe\">`"],
      answer: 1,
      explanation: "`aria-label` overrides the visible text, so the accessible name is \"Join newsletter\" and does not contain \"Subscribe\" (WCAG 2.5.3 Label in Name).",
    },
    {
      id: "m5-inert",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which HTML attribute makes a subtree non-focusable, non-interactive and hidden from assistive technology while keeping it visible? (attribute name)",
      accepted: ["inert"],
      explanation: "`inert` is ideal for page content behind a modal dialog. `<dialog>` opened with `showModal()` makes the rest of the page inert automatically.",
    },
  ],
  assignment: {
    title: "Audit and fix an inaccessible sign-up page",
    brief: "Take a sign-up page (your own, or build a deliberately flawed one with div buttons, placeholder-only inputs, low-contrast text, an icon-only close button and a custom dropdown). Audit it, then fix every issue and document the before/after.",
    requirements: [
      "Run axe DevTools or Lighthouse and record every violation with its WCAG criterion",
      "Complete the sign-up journey with keyboard only and record barriers",
      "Fix semantics first (native elements, labels), then add ARIA only where needed",
      "Add a status live region that announces successful submission and an error summary that receives focus on failure",
    ],
    acceptanceCriteria: [
      "axe reports zero violations",
      "Every control has a visible label contained in its accessible name, verified in the DevTools accessibility pane",
      "All text meets 4.5:1 (or 3:1 for large text) and focus indicators meet 3:1",
      "The full journey works with keyboard only and with VoiceOver or NVDA, including the dropdown",
    ],
    stretchGoals: [
      "Respect prefers-reduced-motion for any animation",
      "Write Testing Library tests that query controls by role and name",
    ],
  },
  summary: [
    "WCAG 2.2 AA, organised by POUR, is the practical target for most products.",
    "Native HTML provides roles, names, states and keyboard behaviour; the accessibility tree is what assistive tech sees.",
    "Keyboard operability, visible focus, logical order and sufficient contrast are the foundation.",
    "ARIA adds semantics only: prefer native elements, keep states in sync, name every control and never hide focusable content.",
    "Live regions (status/alert) announce changes that happen away from focus.",
  ],
};

export default accessibility;
