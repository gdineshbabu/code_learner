import type { Course } from "@/types/content";
import linuxFundamentals from "./modules/01-linux-fundamentals";
import shellScripting from "./modules/02-shell-scripting";
import networkingFundamentals from "./modules/03-networking-fundamentals";
import dnsHttpSsh from "./modules/04-dns-http-ssh";
import infrastructureAsCode from "./modules/05-infrastructure-as-code";
import observability from "./modules/06-observability";
import reliabilityOperations from "./modules/07-reliability-operations";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "devops",
  title: "DevOps Foundations",
  shortTitle: "DevOps",
  icon: "terminal",
  category: "cloud-devops",
  tagline: "Linux, shell scripting, networking, Infrastructure as Code and monitoring.",
  description: "DevOps combines culture and tooling to ship software quickly and reliably. This course covers the foundations every engineer needs: Linux, the shell, networking, IaC and observability.",
  prerequisites: ["git"],
  objectives: [
      "Navigate and administer Linux systems",
      "Write robust shell scripts",
      "Understand TCP/IP, DNS, HTTP/HTTPS and SSH",
      "Provision infrastructure with Terraform",
      "Set up monitoring, logging and alerting",
      "Run services reliably with SLOs, incident response, configuration management and secrets management"
  ],
  introduction: "Shell and Terraform exercises are self-checked with explicit criteria and reference solutions, since they cannot run inside a browser.",
  applications: ["Operating production services","Automating infrastructure","Incident response"],
  modules: [linuxFundamentals, shellScripting, networkingFundamentals, dnsHttpSsh, infrastructureAsCode, observability, reliabilityOperations],
  projects: ["cloud-native-app"],
  references: [{"label":"Terraform Documentation","url":"https://developer.hashicorp.com/terraform/docs"},{"label":"Prometheus Documentation","url":"https://prometheus.io/docs/introduction/overview/"},{"label":"OpenTelemetry Documentation","url":"https://opentelemetry.io/docs/"},{"label":"Google SRE Books","url":"https://sre.google/books/"}],
};

export default course;
