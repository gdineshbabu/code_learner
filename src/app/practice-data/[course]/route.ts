import { getCourse, getCourses } from "@/lib/content/catalog";
import { itemKey, lessonKey, moduleKey } from "@/lib/content/keys";
import type { PracticeData } from "@/features/practice/types";

export function generateStaticParams() {
  return getCourses().map((c) => ({ course: c.slug }));
}

/** Per-course practice bank (questions, flashcards, exercises), generated at build time. */
export async function GET(_req: Request, { params }: RouteContext<"/practice-data/[course]">) {
  const { course: slug } = await params;
  const course = getCourse(slug);
  if (!course) return Response.json({ error: "Unknown course" }, { status: 404 });
  const data: PracticeData = { course: course.slug, title: course.shortTitle, questions: [], cards: [], exercises: [] };
  for (const m of course.modules) {
    const mk = moduleKey(course.slug, m.slug);
    for (const q of m.quiz) data.questions.push({ ...q, gid: `${mk}#${q.id}`, source: `${course.shortTitle} · ${m.title} quiz` });
    for (const l of m.lessons) {
      const lk = lessonKey(course.slug, m.slug, l.slug);
      const source = `${course.shortTitle} · ${l.title}`;
      for (const q of l.quiz) data.questions.push({ ...q, gid: itemKey(lk, q.id), source, lessonKey: lk });
      for (const c of l.flashcards) data.cards.push({ ...c, gid: itemKey(lk, c.id), source, lessonKey: lk });
      for (const e of l.exercises) data.exercises.push({ gid: itemKey(lk, e.id), lessonKey: lk, source, exercise: e });
    }
  }
  return Response.json(data);
}
