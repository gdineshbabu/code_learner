import type { Course } from "@/types/content";
import partA from "./modules/part-a";
import partB from "./modules/part-b";
import partC from "./modules/part-c";

// Modules live in ./modules/NN-<slug>.ts (default export `Module`). They are
// grouped into part files so several authors can work in parallel.

const course: Course = {
  slug: "javascript",
  title: "JavaScript: Beginner to Advanced",
  shortTitle: "JavaScript",
  icon: "braces",
  category: "languages",
  tagline: "The language of the web, from first variable to event loop internals.",
  description: "JavaScript is the only language that runs natively in every browser and, through Node.js, on servers, CLIs and edge runtimes. This course takes you from absolute zero to a deep understanding of how the engine executes your code: scope, closures, prototypes, the event loop, and performance.",
  prerequisites: [],
  objectives: [
      "Write idiomatic modern JavaScript (ES2015–ES2024)",
      "Explain execution contexts, scope chains, hoisting and closures",
      "Reason about asynchronous code using promises, async/await and the event loop",
      "Work with objects, prototypes and classes confidently",
      "Manipulate the DOM and use browser APIs safely",
      "Build and debug real applications with modern tooling"
  ],
  introduction: "The course is organised in 15 modules that move from fundamentals to engine internals. Every lesson has runnable examples, a visualisation where it helps, exercises with automated tests and a knowledge check. Start at Module 1 even if you have written some JavaScript: the mental models introduced early are reused everywhere.",
  applications: ["Interactive web interfaces","Server-side APIs with Node.js","Command-line tools and build tooling","Mobile and desktop apps (React Native, Electron)","Serverless and edge functions"],
  modules: [...partA, ...partB, ...partC],
  projects: ["calculator","todo-app","weather-dashboard","expense-tracker","shopping-cart"],
  references: [{"label":"MDN JavaScript Guide","url":"https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"},{"label":"ECMAScript Specification","url":"https://tc39.es/ecma262/"}],
};

export default course;
