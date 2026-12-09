import type { Course } from "@/types/content";
import m01 from "./modules/01-document-structure";
import m02 from "./modules/02-semantic-html";
import m03 from "./modules/03-forms";
import m04 from "./modules/04-tables-and-media";
import m05 from "./modules/05-accessibility";
import m06 from "./modules/06-seo-and-rendering";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "html",
  title: "HTML5: Structure, Semantics and Accessibility",
  shortTitle: "HTML",
  icon: "file-type",
  category: "frontend",
  tagline: "Semantic, accessible, SEO-friendly markup and how browsers render it.",
  description: "HTML describes the structure and meaning of web content. Good HTML is the foundation of accessibility, SEO and maintainable CSS.",
  prerequisites: [],
  objectives: [
      "Write valid, semantic HTML documents",
      "Build accessible forms with native validation",
      "Use ARIA only when native semantics are insufficient",
      "Understand the critical rendering path",
      "Add metadata for SEO and social sharing"
  ],
  introduction: "The course covers document structure, semantics, forms, media, accessibility and how the browser turns HTML into pixels. Pair it with the CSS course.",
  applications: ["Every web page and web app","Email templates","Documentation sites","Accessible public-sector services"],
  modules: [m01, m02, m03, m04, m05, m06],
  projects: ["personal-portfolio","calculator"],
  references: [{"label":"MDN HTML","url":"https://developer.mozilla.org/en-US/docs/Web/HTML"},{"label":"WHATWG HTML Living Standard","url":"https://html.spec.whatwg.org/"}],
};

export default course;
