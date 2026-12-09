import type { Module } from "@/types/content";
import landmarks from "../lessons/semantic-html/landmarks-and-sectioning";
import textLevel from "../lessons/semantic-html/text-level-semantics";

const mod: Module = {
  slug: "semantic-html",
  title: "Semantic HTML",
  level: "beginner",
  introduction: `Semantic HTML means choosing elements for what content *is*. This module covers page-level structure (landmarks, sectioning elements and heading hierarchy) and text-level meaning (emphasis, dates, code, lists, figures, quotations), plus the most consequential choice in everyday markup: link or button. You will also use native \`<details>\` and \`<dialog>\` instead of hand-built widgets. Semantics drive accessibility, SEO and maintainability, so the rest of the course builds on them.`,
  objectives: [
    "Structure pages with landmarks and a logical heading hierarchy",
    "Explain implicit ARIA roles and when header/footer/section become landmarks",
    "Choose correct text-level and grouping elements",
    "Decide between links and buttons from behaviour",
    "Use details/summary and dialog for accessible interactive patterns",
  ],
  lessons: [landmarks, textLevel],
  quiz: [
    {
      id: "m2-main",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How many visible `<main>` elements should a page have?",
      options: ["None", "Exactly one", "One per article", "As many as needed"],
      answer: 1,
      explanation: "One visible main landmark identifies the page's primary content and is the target of skip links.",
    },
    {
      id: "m2-link-button",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A \"View order #1042\" control opens the order details page at `/orders/1042`. Which element?",
      options: ["`<button>`", "`<a href=\"/orders/1042\">`", "`<div onclick>`", "`<span role=\"link\">`"],
      answer: 1,
      explanation: "It navigates to a URL, so it is a link: users can open it in a new tab or copy it.",
    },
    {
      id: "m2-outline",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Nesting an `<h1>` inside two `<section>` elements makes screen readers announce it as heading level 3.",
      answer: false,
      explanation: "The outline algorithm was never implemented and has been removed. The tag number is the level.",
    },
    {
      id: "m2-footer",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many `contentinfo` landmarks does this page expose?",
      code: { language: "html", code: `<body>\n  <main>\n    <article><footer>Posted by Ada</footer></article>\n  </main>\n  <footer>© 2026</footer>\n</body>` },
      options: ["0", "1", "2", "3"],
      answer: 1,
      explanation: "Only the page-level footer is `contentinfo`; the footer inside the article is scoped and has no landmark role.",
    },
    {
      id: "m2-elements",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which pairings are correct? (Select all that apply)",
      options: ["Steps of a tutorial → `<ol>`", "Search highlights → `<mark>`", "Title of a book → `<cite>`", "Bold product name in a review → `<strong>`", "Keyboard shortcut → `<kbd>`"],
      answers: [0, 1, 2, 4],
      optionNotes: [null, null, null, "A product name is offset text without extra importance: `<b>` (or CSS).", null],
      explanation: "Each element has a precise meaning; `<strong>` is reserved for importance.",
    },
    {
      id: "m2-name",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which attribute, given the same value on several `<details>` elements, makes only one of them open at a time?",
      accepted: ["name"],
      explanation: "`<details name=\"faq\">` groups disclosures into an exclusive accordion.",
    },
  ],
  assignment: {
    title: "Semantic rebuild of a landing page",
    brief: "Take an existing \"div soup\" landing page (your own or a saved copy of a simple marketing page) and rebuild its markup semantically without changing its appearance.",
    requirements: [
      "Use header, nav (labelled), main, section (named), article, aside and footer where appropriate",
      "Produce a heading hierarchy with one h1 and no skipped levels",
      "Replace every clickable div/span with a correct link or button",
      "Implement the FAQ with details/summary and a sign-up confirmation with dialog",
    ],
    acceptanceCriteria: [
      "A screen reader landmarks list (or the DevTools accessibility tree) shows banner, navigation, main and contentinfo, with distinct nav labels",
      "Your heading-checker script from the lesson reports no issues for the page",
      "All interactive controls are reachable with Tab and operable with Enter (and Space for buttons)",
      "The page looks the same as before (classes kept as CSS hooks)",
    ],
    stretchGoals: [
      "Test the page with NVDA or VoiceOver and write down three things that changed for screen-reader users",
      "Add a skip link that becomes visible on focus",
    ],
  },
  summary: [
    "Semantic elements carry implicit roles that build landmarks and structure in the accessibility tree.",
    "header/footer are banner/contentinfo only at page level; sections and forms become landmarks only when named.",
    "Headings must form a logical hierarchy; the outline algorithm is not real.",
    "Text-level elements (strong, em, time, abbr, code, cite) add meaning styles cannot.",
    "Links navigate and buttons act; native details and dialog replace many custom widgets.",
  ],
};

export default mod;
