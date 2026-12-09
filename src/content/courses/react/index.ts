import type { Course } from "@/types/content";
import partA from "./modules/part-a";
import partB from "./modules/part-b";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "react",
  title: "React.js: Complete Professional Course",
  shortTitle: "React",
  icon: "atom",
  category: "frontend",
  tagline: "Components, hooks, rendering internals, state management and testing.",
  description: "React is a library for building user interfaces from components. This course goes beyond the API to explain how React renders, reconciles and schedules work, so you can build fast, maintainable applications.",
  prerequisites: ["javascript","html","css"],
  objectives: [
      "Think in components, props and state",
      "Use every built-in hook correctly, including effects and refs",
      "Explain rendering, reconciliation, Fiber and batching",
      "Manage server and client state with Zustand, Redux Toolkit and TanStack Query",
      "Apply composition patterns: compound components, render props, HOCs",
      "Test components with React Testing Library and Vitest"
  ],
  introduction: "Interactive visualisations show state updates, re-renders, effects, stale closures and reconciliation as they happen. Code examples use React 19 APIs; historical behaviour is labelled where it differs.",
  applications: ["Single-page applications","Dashboards and admin tools","Design systems and component libraries","Cross-platform apps with React Native"],
  modules: [...partA, ...partB],
  projects: ["ecommerce-frontend","admin-dashboard","blog-platform","form-builder"],
  references: [{"label":"react.dev","url":"https://react.dev/"}],
};

export default course;
