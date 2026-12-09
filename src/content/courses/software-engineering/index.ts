import type { Course } from "@/types/content";
import howProgramsRun from "./modules/01-how-programs-run";
import cleanCode from "./modules/02-clean-code";
import designPrinciples from "./modules/03-design-principles";
import testing from "./modules/04-testing";
import teamwork from "./modules/05-teamwork";
import engineeringPractices from "./modules/06-engineering-practices";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "software-engineering",
  title: "Software Engineering Fundamentals",
  shortTitle: "SE Fundamentals",
  icon: "graduation-cap",
  category: "cs-fundamentals",
  tagline: "How computers and programs work, clean code, design principles, testing, teamwork, architecture and secure engineering practices.",
  description: "Software engineering is more than writing code: it is building systems that are correct, maintainable and changeable by teams over time. This course covers the fundamentals that every other course builds on.",
  prerequisites: [],
  objectives: [
      "Explain how programs execute: CPU, memory, processes and threads",
      "Write clean, readable code and refactor safely",
      "Apply SOLID and common design patterns",
      "Test at the right levels",
      "Work effectively in teams: reviews, estimation and documentation",
      "Structure systems with sound architecture, robust error handling, observability and secure coding practices"
  ],
  introduction: "Start here if you are new to programming. Examples are in JavaScript and run in the browser sandbox.",
  applications: ["Every software project","Code reviews","Technical leadership"],
  modules: [howProgramsRun, cleanCode, designPrinciples, testing, teamwork, engineeringPractices],
  projects: ["todo-app","calculator"],
  references: [{"label":"Refactoring.com","url":"https://refactoring.com/"}],
};

export default course;
