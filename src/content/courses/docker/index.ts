import type { Course } from "@/types/content";
import containerFundamentals from "./modules/01-container-fundamentals";
import imagesAndDockerfiles from "./modules/02-images-and-dockerfiles";
import productionImages from "./modules/03-production-images";
import storageAndNetworking from "./modules/04-storage-and-networking";
import composeAndOperations from "./modules/05-compose-and-operations";
import containerSecurity from "./modules/06-container-security";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "docker",
  title: "Docker and Containers",
  shortTitle: "Docker",
  icon: "container",
  category: "cloud-devops",
  tagline: "Images, containers, Dockerfiles, networking, volumes and Compose.",
  description: "Docker packages applications and their dependencies into portable images that run as isolated containers.",
  prerequisites: ["devops"],
  objectives: [
      "Explain containers vs virtual machines and the Linux features behind them",
      "Write efficient, secure, multi-stage Dockerfiles",
      "Manage volumes, networks and environment configuration",
      "Compose multi-container applications",
      "Optimise image size and build caching",
      "Harden container runtimes, the Docker daemon and the image supply chain"
  ],
  introduction: "A layer visualiser shows how each Dockerfile instruction creates a cached layer.",
  applications: ["Consistent dev environments","Microservice packaging","CI build environments"],
  modules: [containerFundamentals, imagesAndDockerfiles, productionImages, storageAndNetworking, composeAndOperations, containerSecurity],
  projects: ["multi-service-app","cloud-native-app"],
  references: [{"label":"Docker Docs","url":"https://docs.docker.com/"}],
};

export default course;
