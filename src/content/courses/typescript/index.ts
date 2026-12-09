import type { Course } from "@/types/content";
import gettingStarted from "./modules/01-getting-started";
import everydayTypes from "./modules/02-everyday-types";
import composingTypes from "./modules/03-composing-types";
import narrowing from "./modules/04-narrowing";
import functionsAndClasses from "./modules/05-functions-and-classes";
import generics from "./modules/06-generics";
import typeOperators from "./modules/07-type-operators";
import typeLevelProgramming from "./modules/08-type-level-programming";
import modulesAndConfiguration from "./modules/09-modules-and-configuration";
import typescriptInPractice from "./modules/10-typescript-in-practice";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "typescript",
  title: "TypeScript: The Complete Course",
  shortTitle: "TypeScript",
  icon: "file-code",
  category: "languages",
  tagline: "Static types for JavaScript: from annotations to type-level programming.",
  description: "TypeScript adds a static type system on top of JavaScript. Types are checked at compile time and erased at runtime, so you get editor intelligence and early bug detection without changing how JavaScript executes.",
  prerequisites: ["javascript"],
  objectives: [
      "Annotate values, functions and objects precisely",
      "Model domains with unions, intersections and discriminated unions",
      "Write reusable generic functions and types",
      "Use conditional, mapped and template literal types",
      "Configure tsconfig and strict mode for real projects",
      "Apply TypeScript in React, Node.js and NestJS codebases"
  ],
  introduction: "Lessons progress from everyday annotations to advanced type-level programming. Runnable examples are transpiled in the browser (types are stripped, exactly as tsc would emit them), so you can see that types vanish at runtime while still learning what the compiler checks.",
  applications: ["Large frontend applications","Typed backend services","Shared API contracts between client and server","Library authoring with declaration files"],
  modules: [
    gettingStarted,
    everydayTypes,
    composingTypes,
    narrowing,
    functionsAndClasses,
    generics,
    typeOperators,
    typeLevelProgramming,
    modulesAndConfiguration,
    typescriptInPractice,
  ],
  projects: ["form-builder","auth-app","rest-api-app"],
  references: [{"label":"TypeScript Handbook","url":"https://www.typescriptlang.org/docs/handbook/intro.html"}],
};

export default course;
