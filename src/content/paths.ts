import type { LearningPath } from "@/types/content";

/**
 * Role-based learning paths. Courses are listed in the recommended order;
 * learners can still open any course at any time.
 */
export const PATHS: LearningPath[] = [
  {
    slug: "frontend",
    title: "Frontend Developer",
    description: "Build accessible, fast, well-structured user interfaces with modern React and Next.js.",
    icon: "palette",
    courses: ["software-engineering", "html", "css", "javascript", "git", "typescript", "react", "nextjs"],
    milestones: [
      { title: "Web foundations", description: "Semantic HTML, the cascade, layout and responsive design.", courses: ["html", "css"] },
      { title: "Programming the browser", description: "JavaScript fluency, the event loop and the DOM.", courses: ["javascript", "git"] },
      { title: "Typed component architecture", description: "TypeScript and React internals, state and testing.", courses: ["typescript", "react"] },
      { title: "Production frontends", description: "Server Components, caching and deployment with Next.js.", courses: ["nextjs"] },
    ],
    projects: ["personal-portfolio", "todo-app", "weather-dashboard", "ecommerce-frontend", "admin-dashboard", "form-builder"],
  },
  {
    slug: "backend",
    title: "Backend Developer",
    description: "Design and operate reliable APIs, data models and services.",
    icon: "server",
    courses: ["software-engineering", "javascript", "git", "typescript", "nodejs", "express", "rest-apis", "postgresql", "database-design", "redis", "nestjs", "graphql", "docker"],
    milestones: [
      { title: "Language and runtime", description: "JavaScript, TypeScript and how Node.js executes code.", courses: ["javascript", "typescript", "nodejs"] },
      { title: "HTTP APIs", description: "Express, REST design and GraphQL.", courses: ["express", "rest-apis", "graphql"] },
      { title: "Data", description: "SQL, PostgreSQL internals, modelling and caching.", courses: ["postgresql", "database-design", "redis"] },
      { title: "Structured services", description: "NestJS architecture and containerised delivery.", courses: ["nestjs", "docker"] },
    ],
    projects: ["rest-api-app", "auth-app", "realtime-chat", "notification-system"],
  },
  {
    slug: "full-stack",
    title: "Full Stack Developer",
    description: "Own features end to end: UI, API, database and deployment.",
    icon: "layers",
    courses: ["software-engineering", "html", "css", "javascript", "git", "typescript", "react", "nextjs", "nodejs", "rest-apis", "postgresql", "database-design", "nestjs", "docker", "cicd", "system-design"],
    milestones: [
      { title: "Frontend core", description: "HTML, CSS, JavaScript and React.", courses: ["html", "css", "javascript", "react"] },
      { title: "Full-stack framework", description: "TypeScript and Next.js with server-side data.", courses: ["typescript", "nextjs"] },
      { title: "Backend and data", description: "Node.js, REST, PostgreSQL and NestJS.", courses: ["nodejs", "rest-apis", "postgresql", "database-design", "nestjs"] },
      { title: "Shipping and scaling", description: "Containers, pipelines and system design.", courses: ["docker", "cicd", "system-design"] },
    ],
    projects: ["todo-app", "blog-platform", "booking-platform", "multi-tenant-saas", "cloud-native-app"],
  },
  {
    slug: "cloud",
    title: "Cloud Engineer",
    description: "Provision, deploy, secure and operate systems on the cloud.",
    icon: "cloud",
    courses: ["software-engineering", "git", "devops", "docker", "kubernetes", "cicd", "aws", "system-design", "postgresql"],
    milestones: [
      { title: "Operating systems and networks", description: "Linux, shell, networking and IaC.", courses: ["devops", "git"] },
      { title: "Containers", description: "Docker images and Kubernetes orchestration.", courses: ["docker", "kubernetes"] },
      { title: "Delivery", description: "CI/CD pipelines and deployment strategies.", courses: ["cicd"] },
      { title: "Cloud architecture", description: "AWS services and highly available designs.", courses: ["aws", "system-design"] },
    ],
    projects: ["cloud-native-app", "multi-service-app", "scalable-ecommerce"],
  },
  {
    slug: "ai",
    title: "AI Engineer",
    description: "Build dependable applications on top of large language models.",
    icon: "brain",
    courses: ["software-engineering", "python", "javascript", "typescript", "nodejs", "rest-apis", "postgresql", "generative-ai", "system-design"],
    milestones: [
      { title: "Programming foundations", description: "Python and JavaScript/TypeScript fluency.", courses: ["python", "javascript", "typescript"] },
      { title: "Services and data", description: "APIs and databases that LLM apps depend on.", courses: ["nodejs", "rest-apis", "postgresql"] },
      { title: "LLM engineering", description: "Prompting, tools, RAG, agents and evaluation.", courses: ["generative-ai"] },
      { title: "Production AI systems", description: "Scaling, observability and reliability.", courses: ["system-design"] },
    ],
    projects: ["ai-knowledge-assistant", "rag-application"],
  },
  {
    slug: "software-engineer",
    title: "Software Engineer",
    description: "Strong fundamentals that transfer across every stack and interview.",
    icon: "graduation-cap",
    courses: ["software-engineering", "javascript", "git", "dsa", "typescript", "postgresql", "system-design", "python"],
    milestones: [
      { title: "Fundamentals", description: "How software works and how teams build it.", courses: ["software-engineering", "git"] },
      { title: "Problem solving", description: "JavaScript fluency, data structures and algorithms.", courses: ["javascript", "dsa"] },
      { title: "Typed, data-backed systems", description: "TypeScript and relational databases.", courses: ["typescript", "postgresql"] },
      { title: "Design at scale", description: "System design and a second language.", courses: ["system-design", "python"] },
    ],
    projects: ["calculator", "todo-app", "rest-api-app", "notification-system"],
  },
];

/** The canonical end-to-end roadmap shown at the top of the roadmap page. */
export const MAIN_ROADMAP: { title: string; courses: string[] }[] = [
  { title: "Programming fundamentals", courses: ["software-engineering", "git"] },
  { title: "JavaScript", courses: ["javascript"] },
  { title: "HTML + CSS", courses: ["html", "css"] },
  { title: "TypeScript", courses: ["typescript"] },
  { title: "React.js", courses: ["react"] },
  { title: "Next.js", courses: ["nextjs"] },
  { title: "Node.js", courses: ["nodejs", "express", "rest-apis", "graphql"] },
  { title: "NestJS", courses: ["nestjs"] },
  { title: "Databases", courses: ["postgresql", "database-design", "redis"] },
  { title: "Data structures & algorithms", courses: ["dsa"] },
  { title: "System design", courses: ["system-design"] },
  { title: "AWS + DevOps", courses: ["devops", "docker", "kubernetes", "cicd", "aws"] },
  { title: "Generative AI", courses: ["generative-ai", "python"] },
];
