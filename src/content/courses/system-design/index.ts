import type { Course } from "@/types/content";
import m01Foundations from "./modules/01-foundations";
import m02ScalingAvailability from "./modules/02-scaling-availability";
import m03CachingCdn from "./modules/03-caching-cdn";
import m04DataAtScale from "./modules/04-data-at-scale";
import m05DistributedSystems from "./modules/05-distributed-systems";
import m06MessagingEvents from "./modules/06-messaging-events";
import m07ServiceArchitecture from "./modules/07-service-architecture";
import m08ReliabilityObservability from "./modules/08-reliability-observability";
import m09CaseStudiesCore from "./modules/09-case-studies-core";
import m10CaseStudiesCommerce from "./modules/10-case-studies-commerce";
import m11CaseStudiesMedia from "./modules/11-case-studies-media";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "system-design",
  title: "System Design",
  shortTitle: "System Design",
  icon: "workflow",
  category: "architecture",
  tagline: "Designing scalable, reliable distributed systems and real-world architectures.",
  description: "System design is the practice of choosing components and trade-offs to meet functional and non-functional requirements at scale.",
  prerequisites: ["nodejs","postgresql"],
  objectives: [
      "Clarify requirements and estimate capacity",
      "Apply scaling, caching, replication, sharding and queues",
      "Reason about CAP, consistency models and failure modes",
      "Design observable, fault-tolerant systems",
      "Walk through classic designs: URL shortener, chat, feeds, streaming, ride booking"
  ],
  introduction: "Interactive request-flow diagrams show load balancing, caching, consistent hashing and queues. Case studies are self-checked against a rubric of the points interviewers look for.",
  applications: ["Architecting production systems","System design interviews","Technical design reviews"],
  modules: [m01Foundations, m02ScalingAvailability, m03CachingCdn, m04DataAtScale, m05DistributedSystems, m06MessagingEvents, m07ServiceArchitecture, m08ReliabilityObservability, m09CaseStudiesCore, m10CaseStudiesCommerce, m11CaseStudiesMedia],
  projects: ["notification-system","scalable-ecommerce","multi-service-app"],
  references: [{"label":"AWS Well-Architected Framework","url":"https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html"}],
};

export default course;
