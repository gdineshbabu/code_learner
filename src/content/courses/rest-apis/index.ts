import type { Course } from "@/types/content";
import m01 from "./modules/01-rest-foundations";
import m02 from "./modules/02-http-semantics";
import m03 from "./modules/03-caching-and-collections";
import m04 from "./modules/04-errors-versioning-docs";
import m05 from "./modules/05-security-and-reliability";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "rest-apis",
  title: "REST API Design",
  shortTitle: "REST APIs",
  icon: "network",
  category: "backend",
  tagline: "Resource modelling, HTTP semantics, versioning, pagination and API security.",
  description: "REST is an architectural style for networked applications built on HTTP. Well-designed REST APIs are predictable, cacheable and easy to evolve.",
  prerequisites: ["nodejs"],
  objectives: [
      "Model resources and URLs",
      "Use HTTP methods, status codes and headers correctly",
      "Design pagination, filtering, sorting and versioning",
      "Handle errors consistently with problem details",
      "Secure APIs with authentication, authorisation and rate limiting",
      "Document APIs with OpenAPI"
  ],
  introduction: "Lessons focus on design decisions and HTTP semantics, with runnable examples that simulate request handling so you can test idempotency, caching and error formats.",
  applications: ["Public developer APIs","Mobile app backends","Service-to-service communication"],
  modules: [m01, m02, m03, m04, m05],
  projects: ["rest-api-app"],
  references: [{"label":"RFC 9110: HTTP Semantics","url":"https://www.rfc-editor.org/rfc/rfc9110"},{"label":"OpenAPI Specification","url":"https://spec.openapis.org/oas/latest.html"}],
};

export default course;
