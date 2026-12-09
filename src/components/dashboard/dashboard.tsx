"use client";

import { useMemo } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Award, BookOpen, CheckCircle2, Circle, Clock, Flame, GraduationCap, ListChecks, Lock, Target, Trophy } from "lucide-react";
import { useCatalog } from "@/components/layout/catalog-provider";
import { useLearning, useLearningHydrated } from "@/store/learning";
import { useSettings } from "@/store/settings";
import { useIsClient } from "@/hooks/use-is-client";
import { achievements, courseProgress, overview, streaks, todaysGoals } from "@/features/progress/stats";
import { Card, ButtonLink, ProgressBar, SectionTitle, Skeleton } from "@/components/common/ui";
import { CourseIconTile } from "@/components/common/course-icon";
import { ActivityHeatmap } from "./activity-heatmap";
import { MAIN_ROADMAP } from "@/content/paths";
import { formatDuration, formatRelative, cn } from "@/lib/utils";
import { lessonKeyToHref } from "@/lib/content/keys";

function greeting(hour: number) {
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function Dashboard() {
  const catalog = useCatalog();
  const hydrated = useLearningHydrated();
  const isClient = useIsClient();
  const data = useLearning();
  const name = useSettings((s) => s.name);
  const goals = useSettings((s) => s.goals);

  const stats = useMemo(() => overview(catalog, data), [catalog, data]);
  const streak = useMemo(() => streaks(data.activity), [data.activity]);
  const goalStatus = useMemo(() => todaysGoals(data.activity, goals), [data.activity, goals]);
  const badges = useMemo(() => achievements(catalog, data), [catalog, data]);
  const started = useMemo(
    () =>
      catalog.courses
        .map((c) => ({ course: c, progress: courseProgress(c, data) }))
        .filter((x) => x.progress.started)
        .sort((a, b) => b.progress.pct - a.progress.pct),
    [catalog, data],
  );

  if (!hydrated || !isClient) return <DashboardSkeleton />;

  const firstCourse = catalog.courses.find((c) => c.slug === "javascript") ?? catalog.courses[0];
  const firstLesson = firstCourse?.modules[0]?.lessons[0];
  const continueHref = data.lastLesson ? lessonKeyToHref(data.lastLesson.key) : firstLesson ? lessonKeyToHref(firstLesson.key) : "/courses";
  const goalsDone = goalStatus.filter((g) => g.done >= g.target).length;
  const lastLessonInfo = data.lastLesson ? catalog.lessonByKey.get(data.lastLesson.key) : undefined;
  const lastCourseProgress = lastLessonInfo ? courseProgress(lastLessonInfo.course, data) : null;

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <Card className="overflow-hidden">
          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-sm text-muted">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
                {greeting(new Date().getHours())}
                {name ? `, ${name}` : ""}.
              </h1>
              <p className="mt-1.5 max-w-xl text-sm text-muted">
                {data.lastLesson
                  ? `Pick up where you left off: ${data.lastLesson.title}.`
                  : "Start with JavaScript from absolute zero, or open any course: nothing is locked."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ButtonLink href={continueHref} variant="primary">
                  {data.lastLesson ? "Continue learning" : "Start learning"} <ArrowRight className="size-4" />
                </ButtonLink>
                <ButtonLink href="/practice">Practice & revise</ButtonLink>
              </div>
            </div>
            <div className="flex gap-3">
              <MiniStat icon={<Flame className="size-4" />} label="Day streak" value={streak.current} hint={`Longest: ${streak.longest}`} />
              <MiniStat icon={<Target className="size-4" />} label="Goals today" value={`${goalsDone}/${goalStatus.length}`} hint="Daily goals" />
            </div>
          </div>
        </Card>
      </motion.section>

      {/* Overview tiles */}
      <section aria-labelledby="overview-title">
        <h2 id="overview-title" className="sr-only">
          Progress overview
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatTile icon={<BookOpen className="size-4" />} label="Total courses" value={stats.totalCourses} />
          <StatTile icon={<GraduationCap className="size-4" />} label="Courses started" value={stats.coursesStarted} />
          <StatTile icon={<Trophy className="size-4" />} label="Courses completed" value={stats.coursesCompleted} />
          <StatTile icon={<CheckCircle2 className="size-4" />} label="Lessons completed" value={stats.lessonsCompleted} sub={`of ${stats.totalLessons}`} />
          <StatTile icon={<Clock className="size-4" />} label="Learning time" value={formatDuration(stats.totalSeconds)} />
          <StatTile icon={<ListChecks className="size-4" />} label="Quiz average" value={stats.quizAverage === null ? "—" : `${stats.quizAverage}%`} sub={stats.quizzesTaken ? `${stats.quizzesTaken} quizzes` : "No quizzes yet"} />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {/* Continue learning */}
          <Card className="p-5">
            <SectionTitle action={<Link href="/courses" className="text-xs font-medium text-accent hover:underline">All courses</Link>}>Continue learning</SectionTitle>
            {data.lastLesson && lastLessonInfo && lastCourseProgress ? (
              <Link href={continueHref} className="group flex items-center gap-4 rounded-lg border border-line p-4 transition-colors hover:border-accent/40 hover:bg-accent-soft/40">
                <CourseIconTile name={lastLessonInfo.course.icon} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted">
                    {lastLessonInfo.course.shortTitle} · {lastLessonInfo.module.title} · {formatRelative(data.lastLesson.at)}
                  </p>
                  <p className="mt-0.5 truncate font-medium text-fg">{data.lastLesson.title}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <ProgressBar value={lastCourseProgress.pct} label="Course progress" />
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {lastCourseProgress.completed}/{lastCourseProgress.total}
                    </span>
                  </div>
                </div>
                <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            ) : (
              <p className="text-sm text-muted">
                You haven’t opened a lesson yet.{" "}
                {firstLesson && (
                  <Link href={lessonKeyToHref(firstLesson.key)} className="font-medium text-accent hover:underline">
                    Start with “{firstLesson.title}”
                  </Link>
                )}
              </p>
            )}
            {started.length > 0 && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {started.slice(0, 6).map(({ course, progress }) => (
                  <li key={course.slug}>
                    <Link href={`/courses/${course.slug}`} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2">
                      <CourseIconTile name={course.icon} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between text-xs">
                          <span className="truncate font-medium text-fg">{course.shortTitle}</span>
                          <span className="tabular-nums text-muted">{progress.pct}%</span>
                        </div>
                        <ProgressBar value={progress.pct} className="mt-1.5" tone={progress.done ? "success" : "accent"} label={`${course.shortTitle} progress`} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Activity */}
          <Card className="p-5">
            <SectionTitle>Activity</SectionTitle>
            <ActivityHeatmap activity={data.activity} />
          </Card>

          {/* Roadmap */}
          <Card className="p-5">
            <SectionTitle action={<Link href="/roadmap" className="text-xs font-medium text-accent hover:underline">Open roadmap</Link>}>Learning roadmap</SectionTitle>
            <ol className="relative space-y-1">
              {MAIN_ROADMAP.map((stage, i) => {
                const courses = stage.courses.map((s) => catalog.bySlug.get(s)).filter((c): c is NonNullable<typeof c> => Boolean(c));
                const totals = courses.reduce(
                  (acc, c) => {
                    const p = courseProgress(c, data);
                    return { done: acc.done + p.completed, total: acc.total + p.total };
                  },
                  { done: 0, total: 0 },
                );
                const pct = totals.total ? Math.round((totals.done / totals.total) * 100) : 0;
                return (
                  <li key={stage.title} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
                    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums", pct === 100 ? "border-success bg-success-soft text-success" : pct > 0 ? "border-accent bg-accent-soft text-accent" : "border-line text-muted")}>
                      {pct === 100 ? <CheckCircle2 className="size-3.5" /> : i + 1}
                    </span>
                    <span className="w-44 shrink-0 truncate text-sm text-fg">{stage.title}</span>
                    <span className="hidden min-w-0 flex-1 truncate text-xs text-muted md:block">{courses.map((c) => c.shortTitle).join(" · ")}</span>
                    <span className="w-24 shrink-0">
                      <ProgressBar value={pct} tone={pct === 100 ? "success" : "accent"} label={`${stage.title} progress`} />
                    </span>
                    <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted">{pct}%</span>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Daily goals */}
          <Card className="p-5">
            <SectionTitle action={<Link href="/settings#goals" className="text-xs font-medium text-accent hover:underline">Edit goals</Link>}>Today’s goals</SectionTitle>
            {goalStatus.length === 0 ? (
              <p className="text-sm text-muted">All daily goals are turned off.</p>
            ) : (
              <ul className="space-y-3">
                {goalStatus.map((g) => {
                  const done = g.done >= g.target;
                  return (
                    <li key={g.key}>
                      <div className="mb-1.5 flex items-center gap-2 text-sm">
                        {done ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <Circle className="size-4 text-muted" aria-hidden />}
                        <span className={cn("flex-1", done ? "text-fg" : "text-fg-2")}>{g.label}</span>
                        <span className="text-xs tabular-nums text-muted">
                          {Math.min(g.done, g.target)}/{g.target}
                          <span className="sr-only">{done ? " (done)" : ""}</span>
                        </span>
                      </div>
                      <ProgressBar value={(g.done / g.target) * 100} tone={done ? "success" : "accent"} label={g.label} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Achievements */}
          <Card className="p-5">
            <SectionTitle>
              Achievements <span className="ml-1 text-xs font-normal text-muted">{badges.filter((b) => b.unlocked).length}/{badges.length}</span>
            </SectionTitle>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {badges.map((b, i) => (
                <motion.li
                  key={b.id}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.02, duration: 0.2 }}
                  className={cn("flex items-start gap-3 rounded-lg border p-3", b.unlocked ? "border-success/30 bg-success-soft/60" : "border-line")}
                >
                  <span className={cn("mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full", b.unlocked ? "bg-success text-white dark:text-bg" : "bg-surface-3 text-muted")}>
                    {b.unlocked ? <Award className="size-3.5" /> : <Lock className="size-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">{b.title}</p>
                    <p className="text-xs text-muted">{b.description}</p>
                    {!b.unlocked && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <ProgressBar value={b.progress * 100} label={`${b.title} progress`} />
                        <span className="shrink-0 text-[10px] tabular-nums text-muted">{b.detail}</span>
                      </div>
                    )}
                  </div>
                </motion.li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: React.ReactNode; hint: string }) {
  return (
    <div className="min-w-32 rounded-lg border border-line bg-surface-2/60 px-4 py-3">
      <div className="flex items-center gap-1.5 text-xs text-muted">
        {icon}
        {label}
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-fg">{value}</p>
      <p className="text-[11px] text-muted">{hint}</p>
    </div>
  );
}

function StatTile({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted">
        {icon}
        {label}
      </div>
      <p className="mt-1.5 text-xl font-semibold tabular-nums text-fg">{value}</p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading your progress">
      <Skeleton className="h-40 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
