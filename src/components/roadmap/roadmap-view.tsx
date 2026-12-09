"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, CircleDot, FolderGit2, Route } from "lucide-react";
import type { CourseIconName, LearningPath } from "@/types/content";
import type { CatalogCourse } from "@/types/catalog";
import { useCatalog } from "@/components/layout/catalog-provider";
import { useLearning } from "@/store/learning";
import { courseProgress, type CourseProgress } from "@/features/progress/stats";
import { CourseIcon, CourseIconTile } from "@/components/common/course-icon";
import { ProgressBar } from "@/components/common/ui";
import { cn } from "@/lib/utils";

interface Stage {
  title: string;
  description?: string;
  courses: string[];
}

type PathInfo = Pick<LearningPath, "slug" | "title" | "description" | "courses" | "milestones"> & { icon: CourseIconName; projects: { slug: string; title: string }[] };

export function RoadmapView({ main, paths }: { main: Stage[]; paths: PathInfo[] }) {
  const [active, setActive] = useState<string>("main");
  const { bySlug } = useCatalog();
  const lessons = useLearning((s) => s.lessons);
  const progressOf = (slug: string) => {
    const c = bySlug.get(slug);
    return c ? courseProgress(c, { lessons }) : undefined;
  };

  const path = paths.find((p) => p.slug === active);
  const stages: Stage[] = path ? path.milestones : main;
  const courseSet = [...new Set(stages.flatMap((s) => s.courses))];
  const totals = courseSet.reduce(
    (acc, slug) => {
      const p = progressOf(slug);
      return p ? { done: acc.done + p.completed, total: acc.total + p.total } : acc;
    },
    { done: 0, total: 0 },
  );
  const pct = totals.total ? Math.round((totals.done / totals.total) * 100) : 0;
  // The first stage that isn't finished is the learner's current focus.
  const currentIndex = stages.findIndex((s) => s.courses.some((c) => !progressOf(c)?.done));

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
      <nav aria-label="Learning paths" className="space-y-1 lg:sticky lg:top-20 lg:self-start">
        <PathTab active={active === "main"} onClick={() => setActive("main")} icon={<Route className="size-4" />} title="Complete roadmap" sub={`${main.length} stages`} />
        <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted">Career paths</p>
        {paths.map((p) => (
          <PathTab key={p.slug} active={active === p.slug} onClick={() => setActive(p.slug)} icon={<CourseIcon name={p.icon} className="size-4" />} title={p.title} sub={`${p.courses.length} courses`} />
        ))}
      </nav>

      <div className="min-w-0 space-y-6">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-lg font-semibold text-fg">{path ? path.title : "Complete full-stack roadmap"}</h2>
          <p className="mt-1 text-sm text-muted">{path ? path.description : "The recommended order through every course, from programming fundamentals to generative AI."}</p>
          <div className="mt-4 flex items-center gap-3">
            <ProgressBar value={pct} tone={pct === 100 ? "success" : "accent"} label="Path progress" />
            <span className="shrink-0 text-sm tabular-nums text-fg-2">{totals.done}/{totals.total} lessons · {pct}%</span>
          </div>
        </div>

        <ol className="relative space-y-4 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-line">
          {stages.map((s, i) => {
            const prog = s.courses.map(progressOf).filter((p): p is CourseProgress => Boolean(p));
            const done = prog.length > 0 && prog.every((p) => p.done);
            const started = prog.some((p) => p.started);
            const Icon = done ? CheckCircle2 : started || i === currentIndex ? CircleDot : Circle;
            return (
              <li key={s.title} className="relative flex gap-4">
                <span className={cn("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border bg-surface", done ? "border-success text-success" : i === currentIndex ? "border-accent text-accent" : "border-line text-muted")}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className={cn("min-w-0 flex-1 rounded-xl border bg-surface p-4", i === currentIndex ? "border-accent/40" : "border-line")}>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-xs text-muted">Stage {i + 1}</span>
                    <h3 className="font-semibold text-fg">{s.title}</h3>
                    {done && <span className="text-xs font-medium text-success">Complete</span>}
                    {i === currentIndex && !done && <span className="text-xs font-medium text-accent">Current focus</span>}
                  </div>
                  {s.description && <p className="mt-1 text-sm text-muted">{s.description}</p>}
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {s.courses.map((slug) => {
                      const c = bySlug.get(slug);
                      if (!c) return null;
                      return <CourseNode key={slug} course={c} progress={progressOf(slug)!} />;
                    })}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>

        {path && path.projects.length > 0 && (
          <section className="rounded-xl border border-line bg-surface p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-fg"><FolderGit2 className="size-4 text-accent" />Portfolio projects for this path</h3>
            <ul className="flex flex-wrap gap-2">
              {path.projects.map((p) => (
                <li key={p.slug}><Link href={`/projects/${p.slug}`} className="inline-flex rounded-lg border border-line px-3 py-1.5 text-sm text-fg-2 hover:border-accent/40 hover:text-accent">{p.title}</Link></li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function PathTab({ active, onClick, icon, title, sub }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", active ? "bg-accent-soft text-accent" : "text-fg-2 hover:bg-surface-2")}>
      {icon}
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted">{sub}</span>
      </span>
    </button>
  );
}

function CourseNode({ course, progress }: { course: CatalogCourse; progress: CourseProgress }) {
  return (
    <li>
      <Link href={`/courses/${course.slug}`} className="flex items-center gap-3 rounded-lg border border-line p-2.5 hover:border-accent/40">
        <CourseIconTile name={course.icon} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-fg">{course.shortTitle}</span>
          <span className="mt-1 flex items-center gap-2">
            <ProgressBar value={progress.pct} tone={progress.done ? "success" : "accent"} label={`${course.shortTitle} progress`} />
            <span className="text-[11px] tabular-nums text-muted">{progress.pct}%</span>
          </span>
        </span>
      </Link>
    </li>
  );
}
