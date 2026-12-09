import type { Course } from "@/types/content";
import m01 from "./modules/01-fundamentals";
import m02 from "./modules/02-modules-and-dependency-injection";
import m03 from "./modules/03-controllers-and-dtos";
import m04 from "./modules/04-request-pipeline";
import m05 from "./modules/05-authentication-authorization";
import m06 from "./modules/06-databases-prisma-typeorm";
import m07 from "./modules/07-file-uploads-and-api-docs";
import m08 from "./modules/08-queues-caching-websockets";
import m09 from "./modules/09-microservices";
import m10 from "./modules/10-testing-performance-production";
import m11 from "./modules/11-capstone-order-management-api";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "nestjs",
  title: "NestJS: Professional Backend Engineering",
  shortTitle: "NestJS",
  icon: "boxes",
  category: "backend",
  tagline: "Modules, dependency injection, the request pipeline, data access and microservices.",
  description: "NestJS is a structured, TypeScript-first framework for building scalable server-side applications. It layers modules, dependency injection and a well-defined request pipeline on top of Express or Fastify.",
  prerequisites: ["typescript","nodejs"],
  objectives: [
      "Organise applications with modules, controllers and providers",
      "Understand dependency injection and provider scopes",
      "Use pipes, guards, interceptors and exception filters",
      "Implement authentication and role-based authorisation",
      "Integrate PostgreSQL with Prisma or TypeORM",
      "Add queues, caching, WebSockets, microservices and tests"
  ],
  introduction: "Each concept is mapped onto the NestJS request pipeline so you know exactly when your code runs. The course ends with a complete real-world backend project.",
  applications: ["Enterprise APIs","Modular monoliths","Microservice systems","Real-time gateways"],
  modules: [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11],
  projects: ["rest-api-app","booking-platform","multi-tenant-saas","notification-system"],
  references: [{"label":"NestJS Documentation","url":"https://docs.nestjs.com/"}],
};

export default course;
