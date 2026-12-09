import type { Catalog, CatalogCourse } from "@/types/catalog";
import type { DayActivity, LearningData } from "@/store/learning";
import type { DailyGoals } from "@/store/settings";
import { addDays, dayKey } from "@/lib/utils";

/** All numbers are derived from persisted learner activity: nothing is invented. */

export interface CourseProgress {
  completed: number;
  total: number;
  pct: number;
  started: boolean;
  done: boolean;
  seconds: number;
}

export function courseProgress(course: CatalogCourse, data: Pick<LearningData, "lessons">): CourseProgress {
  let completed = 0;
  let started = false;
  let seconds = 0;
  for (const m of course.modules)
    for (const l of m.lessons) {
      const p = data.lessons[l.key];
      if (p) {
        started = true;
        seconds += p.seconds;
        if (p.completedAt) completed++;
      }
    }
  const total = course.lessonCount;
  return { completed, total, pct: total ? Math.round((completed / total) * 100) : 0, started, done: total > 0 && completed === total, seconds };
}

export function moduleProgress(lessonKeys: string[], data: Pick<LearningData, "lessons">) {
  const completed = lessonKeys.filter((k) => data.lessons[k]?.completedAt).length;
  return { completed, total: lessonKeys.length, pct: lessonKeys.length ? Math.round((completed / lessonKeys.length) * 100) : 0 };
}

export function isActiveDay(d: DayActivity | undefined): boolean {
  return Boolean(d && (d.lessons > 0 || d.exercises > 0 || d.quizzes > 0 || d.cards > 0 || d.seconds >= 60));
}

/** Current streak counts today if active, otherwise continues from yesterday. */
export function streaks(activity: Record<string, DayActivity>, today = new Date()): { current: number; longest: number } {
  let current = 0;
  let cursor = isActiveDay(activity[dayKey(today)]) ? today : addDays(today, -1);
  while (isActiveDay(activity[dayKey(cursor)])) {
    current++;
    cursor = addDays(cursor, -1);
  }
  const days = Object.keys(activity)
    .filter((k) => isActiveDay(activity[k]))
    .sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of days) {
    if (prev) {
      const [y, m, d] = prev.split("-").map(Number);
      run = dayKey(addDays(new Date(y, m - 1, d), 1)) === k ? run + 1 : 1;
    } else run = 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  return { current, longest: Math.max(longest, current) };
}

export interface Overview {
  totalCourses: number;
  coursesStarted: number;
  coursesCompleted: number;
  lessonsCompleted: number;
  totalLessons: number;
  totalSeconds: number;
  quizAverage: number | null;
  quizzesTaken: number;
  exercisesSolved: number;
  cardsReviewed: number;
}

export function overview(catalog: Catalog, data: LearningData): Overview {
  const progress = catalog.courses.map((c) => courseProgress(c, data));
  const attempts = data.quizAttempts.filter((a) => a.total > 0);
  return {
    totalCourses: catalog.courses.length,
    coursesStarted: progress.filter((p) => p.started).length,
    coursesCompleted: progress.filter((p) => p.done).length,
    lessonsCompleted: Object.values(data.lessons).filter((l) => l.completedAt).length,
    totalLessons: catalog.courses.reduce((n, c) => n + c.lessonCount, 0),
    totalSeconds: Object.values(data.activity).reduce((n, d) => n + d.seconds, 0),
    quizAverage: attempts.length ? Math.round((attempts.reduce((n, a) => n + a.score / a.total, 0) / attempts.length) * 100) : null,
    quizzesTaken: attempts.length,
    exercisesSolved: Object.values(data.exercises).filter((e) => e.solvedAt).length,
    cardsReviewed: Object.values(data.flashcards).reduce((n, c) => n + c.reviews, 0),
  };
}

export interface GoalStatus {
  key: keyof DailyGoals;
  label: string;
  done: number;
  target: number;
}

export function todaysGoals(activity: Record<string, DayActivity>, goals: DailyGoals, today = new Date()): GoalStatus[] {
  const d = activity[dayKey(today)];
  const items: GoalStatus[] = [
    { key: "lessons", label: goals.lessons === 1 ? "Complete 1 lesson" : `Complete ${goals.lessons} lessons`, done: d?.lessons ?? 0, target: goals.lessons },
    { key: "exercises", label: `Solve ${goals.exercises} exercise${goals.exercises === 1 ? "" : "s"}`, done: d?.exercises ?? 0, target: goals.exercises },
    { key: "quizzes", label: `Take ${goals.quizzes} quiz${goals.quizzes === 1 ? "" : "zes"}`, done: d?.quizzes ?? 0, target: goals.quizzes },
    { key: "cards", label: `Revise ${goals.cards} flashcard${goals.cards === 1 ? "" : "s"}`, done: d?.cards ?? 0, target: goals.cards },
  ];
  return items.filter((g) => g.target > 0);
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progress: number; // 0–1
  detail: string;
}

export function achievements(catalog: Catalog, data: LearningData): Achievement[] {
  const ov = overview(catalog, data);
  const { longest } = streaks(data.activity);
  const levelByKey = new Map<string, string>();
  for (const c of catalog.courses) for (const m of c.modules) for (const l of m.lessons) levelByKey.set(l.key, l.level);
  const advancedDone = Object.entries(data.lessons).filter(([k, v]) => v.completedAt && ["advanced", "expert"].includes(levelByKey.get(k) ?? "")).length;
  const perfectQuiz = data.quizAttempts.some((a) => a.total >= 3 && a.score === a.total);
  const hours = ov.totalSeconds / 3600;

  const make = (id: string, title: string, description: string, value: number, target: number, unit: string): Achievement => ({
    id,
    title,
    description,
    unlocked: value >= target,
    progress: Math.min(1, target ? value / target : 0),
    detail: `${Math.min(value, target).toLocaleString(undefined, { maximumFractionDigits: 1 })}/${target} ${unit}`,
  });

  return [
    make("first-lesson", "First steps", "Complete your first lesson", ov.lessonsCompleted, 1, "lesson"),
    make("ten-lessons", "Getting serious", "Complete 10 lessons", ov.lessonsCompleted, 10, "lessons"),
    make("first-course", "Graduate", "Complete every lesson in a course", ov.coursesCompleted, 1, "course"),
    make("ten-exercises", "Problem solver", "Solve 10 exercises", ov.exercisesSolved, 10, "exercises"),
    make("fifty-exercises", "Practice makes permanent", "Solve 50 exercises", ov.exercisesSolved, 50, "exercises"),
    make("streak-7", "One full week", "Reach a 7-day learning streak", longest, 7, "days"),
    make("advanced", "Into the deep end", "Complete an advanced or expert lesson", advancedDone, 1, "lesson"),
    make("perfect-quiz", "Flawless", "Score 100% on a quiz with 3+ questions", perfectQuiz ? 1 : 0, 1, "quiz"),
    make("cards-100", "Memory palace", "Review 100 flashcards", ov.cardsReviewed, 100, "reviews"),
    make("hours-10", "Ten focused hours", "Spend 10 hours learning", Number(hours.toFixed(1)), 10, "hours"),
  ];
}

/** Activity for the last `weeks` weeks, oldest first, aligned to weeks starting Monday. */
export function heatmapDays(activity: Record<string, DayActivity>, weeks = 26, today = new Date()) {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dow = (end.getDay() + 6) % 7; // Monday = 0
  const start = addDays(end, -(weeks * 7 - 1) + (6 - dow));
  const days: { key: string; date: Date; score: number; activity?: DayActivity; future: boolean }[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(start, i);
    const key = dayKey(date);
    const a = activity[key];
    const score = a ? a.lessons * 3 + a.exercises * 2 + a.quizzes * 2 + Math.min(a.cards, 20) * 0.25 + Math.min(a.seconds / 600, 6) : 0;
    days.push({ key, date, score, activity: a, future: date > end });
  }
  return days;
}
