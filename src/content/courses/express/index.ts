import type { Course } from "@/types/content";
import m01 from "./modules/01-fundamentals";
import m02 from "./modules/02-middleware-and-errors";
import m03 from "./modules/03-building-apis";
import m04 from "./modules/04-auth-and-security";
import m05 from "./modules/05-testing-and-production";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "express",
  title: "Express.js: Web Servers and APIs",
  shortTitle: "Express",
  icon: "route",
  category: "backend",
  tagline: "Routing, middleware, error handling and structuring Express applications.",
  description: "Express is a minimal web framework for Node.js built around a middleware pipeline. Most Node web frameworks borrow its request/response model, so understanding Express transfers widely.",
  prerequisites: ["nodejs"],
  objectives: [
      "Define routes and route parameters",
      "Write and order middleware correctly",
      "Handle errors centrally, including async errors",
      "Validate input and structure larger applications",
      "Secure an Express app for production"
  ],
  introduction: "A visual middleware pipeline shows how a request flows through your stack. Examples target Express 5, which forwards rejected promises to error handlers.",
  applications: ["REST APIs","Backend-for-frontend services","Server-rendered sites","Webhooks and integrations"],
  modules: [m01, m02, m03, m04, m05],
  projects: ["rest-api-app","auth-app"],
  references: [{"label":"Express Documentation","url":"https://expressjs.com/"}],
};

export default course;
