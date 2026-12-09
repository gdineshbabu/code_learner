import type { Course } from "@/types/content";
import foundations from "./modules/01-foundations";
import dataStructures from "./modules/02-data-structures";
import caching from "./modules/03-caching";
import coordinationAndMessaging from "./modules/04-coordination-and-messaging";
import persistenceAndScaling from "./modules/05-persistence-and-scaling";
import redisInProduction from "./modules/06-redis-in-production";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "redis",
  title: "Redis: Caching and Data Structures",
  shortTitle: "Redis",
  icon: "zap",
  category: "databases",
  tagline: "In-memory data structures, caching patterns, pub/sub, streams and persistence.",
  description: "Redis is an in-memory data structure server used for caching, rate limiting, queues, leaderboards and real-time messaging.",
  prerequisites: ["nodejs"],
  objectives: [
      "Use strings, hashes, lists, sets, sorted sets and streams",
      "Implement caching patterns and expiry strategies",
      "Build rate limiters, locks and queues",
      "Understand persistence (RDB/AOF), replication and clustering",
      "Avoid common production pitfalls"
  ],
  introduction: "Runnable examples use a small in-memory Redis model written in JavaScript so you can see how each command changes state.",
  applications: ["Application caching","Session storage","Rate limiting","Leaderboards and counters","Job queues"],
  modules: [foundations, dataStructures, caching, coordinationAndMessaging, persistenceAndScaling, redisInProduction],
  projects: ["notification-system","realtime-chat"],
  references: [{"label":"Redis Documentation","url":"https://redis.io/docs/latest/"}],
};

export default course;
