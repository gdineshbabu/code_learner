import type { Module } from "@/types/content";
import selectorsAndCombinators from "../lessons/selectors-and-cascade/selectors-and-combinators";
import pseudoClassesAndPseudoElements from "../lessons/selectors-and-cascade/pseudo-classes-and-pseudo-elements";
import specificityAndTheCascade from "../lessons/selectors-and-cascade/specificity-and-the-cascade";
import inheritanceAndComputedValues from "../lessons/selectors-and-cascade/inheritance-and-computed-values";

const selectorsAndCascade: Module = {
  slug: "selectors-and-cascade",
  title: "Selectors, Specificity and the Cascade",
  level: "beginner",
  introduction: `Every CSS question eventually becomes two questions: *which elements does this rule apply to?* and *when several rules apply, which one wins?* This module answers both. You will learn the full selector toolkit (including :has() and native nesting), how the cascade sorts competing declarations by origin, layers, specificity and order, and how values are inherited and computed when no rule applies.`,
  objectives: [
    "Write precise selectors with combinators, attribute selectors, pseudo-classes and pseudo-elements",
    "Calculate specificity and predict the winning declaration in the cascade",
    "Structure CSS with cascade layers and :where() instead of !important",
    "Explain inheritance, CSS-wide keywords and the computed-value pipeline",
  ],
  lessons: [selectorsAndCombinators, pseudoClassesAndPseudoElements, specificityAndTheCascade, inheritanceAndComputedValues],
  quiz: [
    {
      id: "m1-spec",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which selector has the highest specificity?",
      options: ["`.a .b .c .d`", "`#x`", "`ul li a span`", "`:where(#x #y) .a`"],
      answer: 1,
      optionNotes: ["(0,4,0)", null, "(0,0,4)", "(0,1,0): :where contributes nothing."],
      explanation: "`#x` is (1,0,0), which beats any selector with zero ids.",
    },
    {
      id: "m1-has",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need to style a `<label>` whose following input is invalid after user interaction. Which selector works?",
      options: ["`input:user-invalid < label`", "`label:has(+ input:user-invalid)`", "`label + input:user-invalid`", "`label:invalid`"],
      answer: 1,
      optionNotes: ["There is no parent/previous combinator `<` in CSS.", null, "This selects the input, not the label.", "Labels are not form controls and are never invalid."],
      explanation: "`:has(+ …)` checks the next sibling, letting you style the preceding label.",
    },
    {
      id: "m1-layers",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A low-specificity rule in a later cascade layer beats a high-specificity rule in an earlier layer (for normal declarations).",
      answer: true,
      explanation: "Layer order is evaluated before specificity.",
    },
    {
      id: "m1-inherit",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`.box { color: teal; border: 3px solid; }` contains a `<p>`. Which is true for the paragraph?",
      options: ["Teal text and a teal border", "Teal text, no border", "Default text, teal border", "No styles at all"],
      answer: 1,
      explanation: "`color` inherits; `border` does not.",
    },
    {
      id: "m1-nth",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Write the `:nth-child()` argument that selects every third element starting with the first (1, 4, 7…).",
      accepted: ["3n+1", "3n + 1"],
      explanation: "n = 0, 1, 2 gives 1, 4, 7.",
    },
    {
      id: "m1-invalid-list",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `.btn:hover, .btn:focus-visibl { background: navy }` not work on hover?",
      options: ["Hover requires JavaScript", "A typo makes the selector list invalid, so the whole rule is dropped", "`:hover` has lower specificity", "Background cannot change on hover"],
      answer: 1,
      explanation: "One invalid selector invalidates the entire list. Fix the typo or use the forgiving `:is()`.",
    },
  ],
  assignment: {
    title: "Untangle a legacy stylesheet",
    brief: "You are given (or create) a 150-line legacy stylesheet with ids, deep selectors and a dozen `!important` declarations styling a header, cards and buttons. Refactor it into a layered, low-specificity stylesheet that renders identically.",
    requirements: [
      "Start the file with an `@layer` order declaration (reset, base, components, utilities)",
      "Remove all id selectors and all `!important` declarations except in utilities that must always apply",
      "Use :where() for reset/base rules and :has()/:focus-visible/:user-invalid where they replace JavaScript or fix accessibility",
      "Document the specificity of the five most important selectors before and after",
    ],
    acceptanceCriteria: [
      "Screenshots before and after match at 375px and 1280px",
      "No selector has specificity above (0,3,0) outside the utilities layer",
      "A new utility class added at the end of the file overrides component styles without !important",
      "DevTools shows no struck-through declarations caused by unintended overrides on the main components",
    ],
    stretchGoals: [
      "Import a third-party stylesheet into a vendor layer and override it",
      "Convert component styles to native nesting",
    ],
  },
  summary: [
    "Selectors combine simple selectors, combinators, pseudo-classes and pseudo-elements; :has() selects by descendants or following siblings.",
    "The cascade orders declarations by origin and importance, context, inline styles, layers, specificity, scope and source order.",
    "Specificity is (ids, classes/attributes/pseudo-classes, types/pseudo-elements), compared column by column; :where() is zero.",
    "Cascade layers make precedence explicit and remove the need for !important.",
    "When nothing in the cascade applies, inherited properties take the parent's computed value and others their initial value.",
  ],
};

export default selectorsAndCascade;
