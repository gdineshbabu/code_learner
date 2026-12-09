"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Clock, Search } from "lucide-react";
import { useCatalog } from "@/components/layout/catalog-provider";
import { useLearning, useLearningHydrated } from "@/store/learning";
import { courseProgress } from "@/features/progress/stats";
import { CourseIconTile } from "@/components/common/course-icon";
import { Badge, ProgressBar } from "@/components/common/ui";
import { cn } from "@/lib/utils";
import type { CourseCategory } from "@/types/content";

export const CATEGORY_LABELS: Record<CourseCategory, string> = {
  languages: "Languages",
  frontend: "Frontend",
  backend: "Backend",
  databases: "Databases",
  "cs-fundamentals": "CS fundamentals",
  architecture: "Architecture",
  "cloud-devops": "Cloud & DevOps",
  ai: "AI",
  tools: "Tools",
};

type StatusFilter = "all" | "in-progress" | "completed" | "not-started";

export function CourseCatalog() {
  const catalog = useCatalog();
  const lessons = useLearning((s) => s.lessons);
  const hydrated = useLearningHydrated();
  const [category, setCategory] = useState<CourseCategory | "all">("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");

  const categories = useMemo(() => [...new Set(catalog.courses.map((c) => c.category))], [catalog]);

  const courses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.courses
      .map((course) => ({ course, progress: courseProgress(course, { lessons }) }))
      .filter(({ course, progress }) => {
        if (category !== "all" && course.category !== category) return false;
        if (q && !`${course.title} ${course.tagline}`.toLowerCase().includes(q)) return false;
        if (status === "completed" && !progress.done) return false;
        if (status === "in-progress" && (!progress.started || progress.done)) return false;
        if (status === "not-started" && progress.started) return false;
        return true;
      });
  }, [catalog, lessons, category, status, query]);

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-72">
          <span className="sr-only">Filter courses</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter courses…"
            className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-fg outline-none placeholder:text-muted focus:border-accent"
          />
        </label>
        <div className="no-scrollbar flex gap-1 overflow-x-auto" role="group" aria-label="Category">
          {(["all", ...categories] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn("shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium", category === c ? "bg-accent-soft text-accent" : "text-fg-2 hover:bg-surface-2")}
            >
              {c === "all" ? "All" : CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusFilter)}
          className="h-9 rounded-lg border border-line bg-surface px-2 text-sm text-fg lg:ml-auto"
          aria-label="Progress filter"
        >
          <option value="all">All progress</option>
          <option value="in-progress">In progress</option>
          <option value="completed">Completed</option>
          <option value="not-started">Not started</option>
        </select>
      </div>

      {courses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-10 text-center text-sm text-muted">No courses match these filters.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map(({ course, progress }, i) => (
            <motion.li key={course.slug} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02, duration: 0.2 }}>
              <Link
                href={`/courses/${course.slug}`}
                className="group flex h-full flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/40"
              >
                <div className="flex items-start gap-3">
                  <CourseIconTile name={course.icon} />
                  <div className="min-w-0">
                    <h2 className="font-semibold leading-snug text-fg group-hover:text-accent">{course.title}</h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">{course.tagline}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Badge>{CATEGORY_LABELS[course.category]}</Badge>
                  <span>{course.modules.length} modules</span>
                  <span aria-hidden>·</span>
                  <span>{course.lessonCount} lessons</span>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" />~{Math.max(1, Math.round(course.totalMinutes / 60))}h
                  </span>
                </div>
                <div className="mt-auto pt-4">
                  {hydrated && progress.started ? (
                    <div className="flex items-center gap-3">
                      <ProgressBar value={progress.pct} tone={progress.done ? "success" : "accent"} label={`${course.title} progress`} />
                      <span className="shrink-0 text-xs tabular-nums text-muted">{progress.pct}%</span>
                    </div>
                  ) : (
                    <p className="text-xs text-muted">{course.prerequisites.length ? `Recommended first: ${course.prerequisites.map((p) => catalog.bySlug.get(p)?.shortTitle ?? p).join(", ")}` : "No prerequisites"}</p>
                  )}
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
