import type { Course } from "@/types/content";
import introduction from "./modules/01-introduction";
import eventLoop from "./modules/02-event-loop";
import modulesAndNpm from "./modules/03-modules-npm";
import coreModules from "./modules/04-core-modules";
import eventsStreamsBuffers from "./modules/05-events-streams-buffers";
import httpServersAndRest from "./modules/06-http-servers-and-rest";
import authenticationAndSecurity from "./modules/07-authentication-and-security";
import configurationAndLogging from "./modules/08-configuration-and-logging";
import scalingAndConcurrency from "./modules/09-scaling-and-concurrency";
import performanceTestingDeployment from "./modules/10-performance-testing-deployment";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "nodejs",
  title: "Node.js: Complete Backend Course",
  shortTitle: "Node.js",
  icon: "server",
  category: "backend",
  tagline: "V8, libuv, the event loop, streams, HTTP servers and production Node.",
  description: "Node.js runs JavaScript outside the browser using V8 and libuv. Its event-driven, non-blocking I/O model makes it well-suited to network services, but only if you understand how the event loop and thread pool behave.",
  prerequisites: ["javascript"],
  objectives: [
      "Explain Node's architecture: V8, libuv, the event loop phases and thread pool",
      "Use core modules: fs, path, os, events, streams, buffers, http",
      "Build HTTP servers and REST APIs from first principles",
      "Implement authentication, security, logging and rate limiting",
      "Scale with worker threads, child processes and clustering",
      "Test, profile and deploy Node services"
  ],
  introduction: "The course starts with runtime internals, then builds up to production concerns. Browser-runnable examples demonstrate the JavaScript parts; Node-only APIs are shown with exact expected output.",
  applications: ["REST and GraphQL APIs","Real-time services (WebSockets)","CLIs and build tools","Streaming data pipelines"],
  modules: [introduction, eventLoop, modulesAndNpm, coreModules, eventsStreamsBuffers, httpServersAndRest, authenticationAndSecurity, configurationAndLogging, scalingAndConcurrency, performanceTestingDeployment],
  projects: ["rest-api-app","realtime-chat","auth-app"],
  references: [{"label":"Node.js Documentation","url":"https://nodejs.org/docs/latest/api/"},{"label":"The Node.js Event Loop","url":"https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick"}],
};

export default course;
