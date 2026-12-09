/** Stable identifiers used for persisted progress. Never change their format. */

export const lessonKey = (course: string, module: string, lesson: string) => `${course}/${module}/${lesson}`;
export const moduleKey = (course: string, module: string) => `${course}/${module}`;
export const itemKey = (lesson: string, id: string) => `${lesson}#${id}`;

export function parseLessonKey(key: string): { course: string; module: string; lesson: string } | null {
  const [course, module, lesson] = key.split("/");
  if (!course || !module || !lesson) return null;
  return { course, module, lesson };
}

export const lessonKeyToHref = (key: string) => `/learn/${key}`;
