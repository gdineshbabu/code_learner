import type { Course } from "@/types/content";
import cloudFundamentals from "./modules/01-cloud-fundamentals";
import computeEc2 from "./modules/02-compute-ec2";
import serverlessAndContainers from "./modules/03-serverless-and-containers";
import storage from "./modules/04-storage";
import networking from "./modules/05-networking";
import databases from "./modules/06-databases";
import securityAndIdentity from "./modules/07-security-and-identity";
import monitoringAndObservability from "./modules/08-monitoring-and-observability";
import messagingAndEvents from "./modules/09-messaging-and-events";
import architecture from "./modules/10-architecture";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "aws",
  title: "AWS Cloud",
  shortTitle: "AWS",
  icon: "cloud",
  category: "cloud-devops",
  tagline: "Cloud fundamentals, core AWS services, networking, security and architecture.",
  description: "Amazon Web Services is the largest public cloud. This course explains cloud concepts and the core AWS services, using simulated workflows: no account, credentials or spend required.",
  prerequisites: ["devops"],
  objectives: [
      "Explain cloud models, regions, AZs and shared responsibility",
      "Choose compute: EC2, Lambda, ECS, EKS, Beanstalk",
      "Use storage and databases: S3, EBS, EFS, RDS, Aurora, DynamoDB, ElastiCache",
      "Design VPC networks with subnets, gateways, security groups and NACLs",
      "Secure workloads with IAM, KMS and Secrets Manager",
      "Build serverless, event-driven, highly available and cost-efficient architectures"
  ],
  introduction: "Architecture diagrams are interactive: trace a request through Route 53, CloudFront, load balancers and subnets. Nothing in this course creates real cloud resources.",
  applications: ["Hosting web applications","Serverless backends","Data platforms","Disaster recovery"],
  modules: [cloudFundamentals, computeEc2, serverlessAndContainers, storage, networking, databases, securityAndIdentity, monitoringAndObservability, messagingAndEvents, architecture],
  projects: ["cloud-native-app","scalable-ecommerce"],
  references: [{"label":"AWS Documentation","url":"https://docs.aws.amazon.com/"}],
};

export default course;
