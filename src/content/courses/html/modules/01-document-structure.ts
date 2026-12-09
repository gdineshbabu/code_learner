import type { Module } from "@/types/content";
import anatomy from "../lessons/document-structure/anatomy-of-an-html-document";
import elementsAndAttributes from "../lessons/document-structure/elements-and-attributes";

const mod: Module = {
  slug: "document-structure",
  title: "Document Structure, Elements and Attributes",
  level: "beginner",
  introduction: `Every web page, from a landing page to a complex single-page app, starts as an HTML document. This module covers the required document skeleton, how the browser parses text into a DOM tree (including how it repairs broken markup), and the rules for elements and attributes: void elements, content models, global and boolean attributes, and escaping. These foundations explain many "mysterious" CSS and JavaScript bugs later in the course.`,
  objectives: [
    "Write a complete HTML document with doctype, language, charset, viewport and title",
    "Explain how the HTML parser tokenises markup and builds the DOM, including error recovery",
    "Nest elements correctly using content categories",
    "Use global, boolean and data-* attributes correctly and distinguish attributes from DOM properties",
    "Escape untrusted text to prevent XSS",
  ],
  lessons: [anatomy, elementsAndAttributes],
  quiz: [
    {
      id: "m1-quirks",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which mode does a page without a doctype render in?",
      options: ["Standards mode", "Quirks mode", "XHTML mode", "Strict mode"],
      answer: 1,
      explanation: "Without a doctype the browser uses quirks mode to emulate legacy rendering. `<!DOCTYPE html>` selects standards mode.",
    },
    {
      id: "m1-tbody",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`document.querySelectorAll(\"table > tr\")` returns an empty list, but the HTML clearly has rows inside a table. Why?",
      options: ["Rows are not elements", "The parser inserted an implied `<tbody>`", "`querySelectorAll` cannot select table elements", "The table needs an id"],
      answer: 1,
      explanation: "The DOM is `table > tbody > tr`. Selectors run against the DOM, not the source.",
    },
    {
      id: "m1-boolean",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`<input required=\"no\">` is a required field.",
      answer: true,
      explanation: "Boolean attributes are true when present; the value is ignored.",
    },
    {
      id: "m1-escape",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You render user comments with `list.innerHTML += \"<li>\" + text + \"</li>\"`. A user posts `<img src=x onerror=alert(1)>`. What is the safest fix?",
      options: ["Strip the word `alert`", "Create the `<li>` with `createElement` and set `textContent`", "Wrap the text in quotes", "Use `outerHTML` instead"],
      answer: 1,
      optionNotes: ["Blocklists are trivially bypassed.", null, "Quotes do nothing outside an attribute.", "`outerHTML` parses HTML just like `innerHTML`."],
      explanation: "`textContent` never parses HTML, so the text is shown literally. Escaping is the fallback when you must build strings.",
    },
    {
      id: "m1-charset",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the tag that should be the first element in `<head>`: `<meta ______=\"utf-8\">`",
      accepted: ["charset"],
      explanation: "`<meta charset=\"utf-8\">` must be within the first 1024 bytes.",
    },
    {
      id: "m1-div-self-close",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Where does the `<p>` end up in the DOM?",
      code: { language: "html", code: `<section>\n  <div class="spacer" />\n  <p>Text</p>\n</section>` },
      options: ["As a sibling of the div", "Inside the div", "Outside the section", "It is dropped"],
      answer: 1,
      explanation: "The slash is ignored on non-void elements, so the div stays open and the paragraph becomes its child until `</section>` closes both.",
    },
  ],
  assignment: {
    title: "Hand-write and validate a multi-section page",
    brief: "Build a single HTML page for a fictional bakery entirely by hand (no frameworks), then validate it and inspect the DOM to compare it with your source.",
    requirements: [
      "Include a correct doctype, `lang`, charset (first), viewport and a descriptive `<title>`",
      "Include at least one list, one table, one image with appropriate `alt`, and a paragraph containing `&`, `<` and a non-ASCII character",
      "Use `data-*` attributes to store a product id on each product and read one back in the browser console via `dataset`",
      "Include at least one boolean attribute that you toggle from the console using the property, not the attribute string",
    ],
    acceptanceCriteria: [
      "The W3C Nu HTML Checker reports zero errors",
      "`document.compatMode` is `CSS1Compat` and `document.characterSet` is `UTF-8`",
      "You can point to at least one node in the DevTools DOM that the parser inserted (for example `<tbody>`) and explain why",
      "No element nests interactive content inside other interactive content",
    ],
    stretchGoals: [
      "Deliberately introduce three parse errors, predict the resulting DOM, then confirm in DevTools",
      "Add a small script that escapes and renders user input into a list using `textContent`",
    ],
  },
  summary: [
    "The doctype selects standards mode; `lang`, charset and viewport are required for correct text, pronunciation and mobile layout.",
    "The parser turns tokens into a DOM using a stack of open elements and never fails; it implies and repairs elements.",
    "Content models (flow, phrasing, interactive) decide valid nesting; `<p>` only takes phrasing content.",
    "Boolean attributes are true when present; DOM properties can differ from attributes.",
    "Escape untrusted text or use `textContent` to prevent XSS.",
  ],
};

export default mod;
