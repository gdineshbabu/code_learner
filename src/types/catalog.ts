import type { CourseCategory, CourseIconName, Level } from "./content";

/**
 * Lightweight, serialisable view of the course content used on the client
 * (navigation, dashboard, progress). It never includes lesson bodies.
 */
export interface CatalogLesson {
  key: string; // course/module/lesson
  slug: string;
  title: string;
  level: Level;
  minutes: number;
  exercises: number;
  quiz: number;
}

export interface CatalogModule {
  key: string; // course/module
  slug: string;
  title: string;
  level: Level;
  lessons: CatalogLesson[];
}

export interface CatalogCourse {
  slug: string;
  title: string;
  shortTitle: string;
  icon: CourseIconName;
  category: CourseCategory;
  tagline: string;
  prerequisites: string[];
  projects: string[];
  modules: CatalogModule[];
  lessonCount: number;
  totalMinutes: number;
}

export interface Catalog {
  courses: CatalogCourse[];
}
