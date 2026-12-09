import type { Course } from "@/types/content";
import ciFoundations from "./modules/01-ci-foundations";
import githubActions from "./modules/02-github-actions";
import deploymentStrategies from "./modules/03-deployment-strategies";
import securityAndMetrics from "./modules/04-security-and-metrics";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "cicd",
  title: "CI/CD and Delivery",
  shortTitle: "CI/CD",
  icon: "infinity",
  category: "cloud-devops",
  tagline: "Continuous integration, delivery pipelines, GitHub Actions and deployment strategies.",
  description: "CI/CD automates building, testing and deploying software so changes reach production safely and frequently.",
  prerequisites: ["git","docker"],
  objectives: [
      "Design CI pipelines with fast, reliable feedback",
      "Write GitHub Actions workflows",
      "Manage artefacts, environments and secrets",
      "Choose deployment strategies: rolling, blue-green, canary, feature flags",
      "Measure delivery performance with DORA metrics"
  ],
  introduction: "A pipeline visualiser lets you simulate failures at each stage and see what gets blocked.",
  applications: ["Automated testing and releases","Infrastructure delivery","Mobile app release trains"],
  modules: [ciFoundations, githubActions, deploymentStrategies, securityAndMetrics],
  projects: ["cloud-native-app"],
  references: [{"label":"GitHub Actions Documentation","url":"https://docs.github.com/en/actions"}],
};

export default course;
