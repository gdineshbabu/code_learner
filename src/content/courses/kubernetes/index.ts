import type { Course } from "@/types/content";
import architecture from "./modules/01-architecture";
import workloads from "./modules/02-workloads";
import networking from "./modules/03-networking";
import configStorage from "./modules/04-config-storage";
import operations from "./modules/05-operations";
import productionOperations from "./modules/06-production-operations";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "kubernetes",
  title: "Kubernetes",
  shortTitle: "Kubernetes",
  icon: "ship",
  category: "cloud-devops",
  tagline: "Pods, Deployments, Services, Ingress, configuration and cluster operations.",
  description: "Kubernetes orchestrates containers across a cluster: scheduling, scaling, healing and networking them declaratively.",
  prerequisites: ["docker"],
  objectives: [
      "Describe the control plane and node components",
      "Deploy workloads with Pods, ReplicaSets and Deployments",
      "Expose apps with Services and Ingress",
      "Configure with ConfigMaps and Secrets",
      "Scale, roll out and roll back safely"
  ],
  introduction: "An interactive cluster view shows how the scheduler places pods and how controllers reconcile desired state.",
  applications: ["Running microservices","Platform engineering","Batch and ML workloads"],
  modules: [architecture, workloads, networking, configStorage, operations, productionOperations],
  projects: ["cloud-native-app","multi-service-app"],
  references: [{"label":"Kubernetes Documentation","url":"https://kubernetes.io/docs/home/"}],
};

export default course;
