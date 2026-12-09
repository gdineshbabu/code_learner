import type { Course } from "@/types/content";
import m01 from "./modules/01-selectors-and-cascade";
import m02 from "./modules/02-box-model-and-positioning";
import m03 from "./modules/03-flexbox";
import m04 from "./modules/04-grid";
import m05 from "./modules/05-responsive-design";
import m06 from "./modules/06-typography-and-colour";
import m07 from "./modules/07-transforms-and-animation";
import m08 from "./modules/08-architecture-and-performance";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "css",
  title: "CSS3: Layout, Design and Animation",
  shortTitle: "CSS",
  icon: "palette",
  category: "frontend",
  tagline: "The cascade, box model, Flexbox, Grid, responsive design and motion.",
  description: "CSS controls presentation: layout, typography, colour and motion. Understanding the cascade, the box model and modern layout systems makes styling predictable instead of trial-and-error.",
  prerequisites: ["html"],
  objectives: [
      "Predict which rule wins using specificity and the cascade",
      "Build layouts with Flexbox and Grid",
      "Create responsive designs with media and container queries",
      "Use transforms, transitions and keyframe animations",
      "Structure CSS for large projects, including Tailwind CSS"
  ],
  introduction: "Visual playgrounds let you manipulate Flexbox, Grid, positioning and the box model directly. Each lesson explains the underlying rule so you can reason about layouts rather than guess.",
  applications: ["Responsive web design","Design systems","Animations and micro-interactions","Print and email styling"],
  modules: [m01, m02, m03, m04, m05, m06, m07, m08],
  projects: ["personal-portfolio","ecommerce-frontend"],
  references: [{"label":"MDN CSS","url":"https://developer.mozilla.org/en-US/docs/Web/CSS"}],
};

export default course;
