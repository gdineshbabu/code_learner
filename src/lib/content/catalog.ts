import { COURSES } from "@/content/courses";
import type { Course, Lesson, Module } from "@/types/content";
import type { Catalog, CatalogCourse } from "@/types/catalog";
import { lessonKey, moduleKey } from "./keys";

/**
 * Server-side access to the full course content.
 * Import only from Server Components, route handlers and scripts: pulling
 * this into a Client Component would bundle every course.
 */

export function getCourses(): Course[] {
  return COURSES;
}

export function getCourse(slug: string): Course | undefined {
  return COURSES.find((c) => c.slug === slug);
}

export function getModule(courseSlug: string, moduleSlug: string): { course: Course; module: Module; index: number } | undefined {
  const course = getCourse(courseSlug);
  if (!course) return undefined;
  const index = course.modules.findIndex((m) => m.slug === moduleSlug);
  if (index === -1) return undefined;
  return { course, module: course.modules[index], index };
}

export interface LessonLocation {
  course: Course;
  module: Module;
  lesson: Lesson;
  moduleIndex: number;
  lessonIndex: number;
  key: string;
}

export function getLesson(courseSlug: string, moduleSlug: string, lessonSlug: string): LessonLocation | undefined {
  const found = getModule(courseSlug, moduleSlug);
  if (!found) return undefined;
  const lessonIndex = found.module.lessons.findIndex((l) => l.slug === lessonSlug);
  if (lessonIndex === -1) return undefined;
  return {
    course: found.course,
    module: found.module,
    lesson: found.module.lessons[lessonIndex],
    moduleIndex: found.index,
    lessonIndex,
    key: lessonKey(courseSlug, moduleSlug, lessonSlug),
  };
}

export interface LessonLink {
  href: string;
  title: string;
  moduleTitle: string;
}

/** Flattened lesson order for a course (used for previous/next navigation). */
export function flatLessons(course: Course): { module: Module; lesson: Lesson }[] {
  return course.modules.flatMap((module) => module.lessons.map((lesson) => ({ module, lesson })));
}

export function lessonHref(courseSlug: string, moduleSlug: string, lessonSlug: string): string {
  return `/learn/${courseSlug}/${moduleSlug}/${lessonSlug}`;
}

export function getNeighbors(loc: LessonLocation): { prev?: LessonLink; next?: LessonLink } {
  const flat = flatLessons(loc.course);
  const i = flat.findIndex((f) => f.module.slug === loc.module.slug && f.lesson.slug === loc.lesson.slug);
  const toLink = (f?: { module: Module; lesson: Lesson }): LessonLink | undefined =>
    f && { href: lessonHref(loc.course.slug, f.module.slug, f.lesson.slug), title: f.lesson.title, moduleTitle: f.module.title };
  return { prev: toLink(flat[i - 1]), next: toLink(flat[i + 1]) };
}

export function toCatalogCourse(course: Course): CatalogCourse {
  const modules = course.modules.map((m) => ({
    key: moduleKey(course.slug, m.slug),
    slug: m.slug,
    title: m.title,
    level: m.level,
    lessons: m.lessons.map((l) => ({
      key: lessonKey(course.slug, m.slug, l.slug),
      slug: l.slug,
      title: l.title,
      level: l.level,
      minutes: l.minutes,
      exercises: l.exercises.length,
      quiz: l.quiz.length,
    })),
  }));
  const lessons = modules.flatMap((m) => m.lessons);
  return {
    slug: course.slug,
    title: course.title,
    shortTitle: course.shortTitle,
    icon: course.icon,
    category: course.category,
    tagline: course.tagline,
    prerequisites: course.prerequisites,
    projects: course.projects,
    modules,
    lessonCount: lessons.length,
    totalMinutes: lessons.reduce((sum, l) => sum + l.minutes, 0),
  };
}

let catalogCache: Catalog | null = null;
export function getCatalog(): Catalog {
  if (!catalogCache) catalogCache = { courses: COURSES.map(toCatalogCourse) };
  return catalogCache;
}

/** Params for every lesson route, for generateStaticParams. */
export function allLessonParams() {
  return COURSES.flatMap((c) =>
    c.modules.flatMap((m) => m.lessons.map((l) => ({ course: c.slug, module: m.slug, lesson: l.slug }))),
  );
}

export function allModuleParams() {
  return COURSES.flatMap((c) => c.modules.map((m) => ({ course: c.slug, module: m.slug })));
}
