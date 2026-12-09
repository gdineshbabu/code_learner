import type { Course } from "@/types/content";
import foundations from "./modules/01-foundations";
import routing from "./modules/02-routing";
import loadingErrors from "./modules/03-loading-errors";
import serverClient from "./modules/04-server-client-components";
import rendering from "./modules/05-rendering-strategies";
import dataCaching from "./modules/06-data-fetching-caching";
import mutations from "./modules/07-mutations";
import proxyAuth from "./modules/08-proxy-auth-security";
import metadataAssets from "./modules/09-metadata-assets-i18n";
import production from "./modules/10-production";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "nextjs",
  title: "Next.js: Complete Advanced Course",
  shortTitle: "Next.js",
  icon: "layers",
  category: "frontend",
  tagline: "App Router, Server Components, rendering strategies, caching and deployment.",
  description: "Next.js is a React framework that adds routing, server rendering, data fetching, caching and deployment conventions. This course targets the App Router and current Next.js behaviour, and calls out where older versions differed.",
  prerequisites: ["react","typescript"],
  objectives: [
      "Structure applications with the App Router, layouts and route groups",
      "Choose between Server and Client Components",
      "Pick the right rendering strategy: static, dynamic, streaming, ISR",
      "Fetch, cache and revalidate data correctly",
      "Mutate data with Server Actions and Route Handlers",
      "Ship optimised, secure, production-ready apps"
  ],
  introduction: "Visualisations walk through the request lifecycle, server/client boundaries, caching layers and streaming. Version-sensitive behaviour is explicitly marked.",
  applications: ["Marketing and content sites","E-commerce storefronts","SaaS dashboards","Full-stack applications with a backend-for-frontend"],
  modules: [foundations, routing, loadingErrors, serverClient, rendering, dataCaching, mutations, proxyAuth, metadataAssets, production],
  projects: ["blog-platform","booking-platform","multi-tenant-saas"],
  references: [{"label":"Next.js Documentation","url":"https://nextjs.org/docs"}],
};

export default course;
