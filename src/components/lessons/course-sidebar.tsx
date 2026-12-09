"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, CircleDot } from "lucide-react";
import { useCatalog } from "@/components/layout/catalog-provider";
import { useLearning } from "@/store/learning";
import { CourseIconTile } from "@/components/common/course-icon";
import { ProgressBar } from "@/components/common/ui";
import { courseProgress } from "@/features/progress/stats";
import { cn } from "@/lib/utils";

/** Left navigation: modules and lessons with completion indicators. */
export function CourseSidebar({ courseSlug, currentKey, onNavigate }: { courseSlug: string; currentKey?: string; onNavigate?: () => void }) {
  const { bySlug } = useCatalog();
  const course = bySlug.get(courseSlug);
  const lessons = useLearning((s) => s.lessons);
  const currentModule = currentKey?.split("/").slice(0, 2).join("/");
  const [open, setOpen] = useState<Set<string>>(() => new Set(currentModule ? [currentModule] : []));
  if (!course) return null;
  const progress = courseProgress(course, { lessons });

  const toggle = (key: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  return (
    <nav aria-label={`${course.shortTitle} lessons`} className="flex h-full flex-col">
      <div className="border-b border-line p-4">
        <Link href={`/courses/${course.slug}`} className="flex items-center gap-2.5" onClick={onNavigate}>
          <CourseIconTile name={course.icon} size="sm" />
          <span className="text-sm font-semibold leading-tight text-fg hover:text-accent">{course.title}</span>
        </Link>
        <div className="mt-3 flex items-center gap-2">
          <ProgressBar value={progress.pct} tone={progress.done ? "success" : "accent"} label="Course progress" />
          <span className="text-[11px] tabular-nums text-muted">{progress.completed}/{progress.total}</span>
        </div>
        <div className="mt-2 flex gap-3 text-[11px]">
          <button type="button" className="text-muted hover:text-fg" onClick={() => setOpen(new Set(course.modules.map((m) => m.key)))}>Expand all</button>
          <button type="button" className="text-muted hover:text-fg" onClick={() => setOpen(new Set())}>Collapse all</button>
        </div>
      </div>
      <ol className="flex-1 overflow-y-auto p-2">
        {course.modules.map((m, i) => {
          const isOpen = open.has(m.key);
          const done = m.lessons.filter((l) => lessons[l.key]?.completedAt).length;
          return (
            <li key={m.key} className="mb-0.5">
              <button
                type="button"
                onClick={() => toggle(m.key)}
                aria-expanded={isOpen}
                className={cn("flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-surface-2", m.key === currentModule && "text-fg")}
              >
                <ChevronRight className={cn("mt-0.5 size-3.5 shrink-0 text-muted transition-transform", isOpen && "rotate-90")} />
                <span className="flex-1">
                  <span className="block text-[13px] font-medium leading-snug text-fg">
                    <span className="mr-1.5 font-mono text-[11px] text-muted">{String(i + 1).padStart(2, "0")}</span>
                    {m.title}
                  </span>
                  <span className="text-[11px] text-muted">{done}/{m.lessons.length} done</span>
                </span>
              </button>
              {isOpen && (
                <ul className="mb-1 ml-4 border-l border-line pl-2">
                  <li>
                    <Link href={`/learn/${m.key}`} onClick={onNavigate} className="block rounded-md px-2 py-1.5 text-[12px] text-muted hover:bg-surface-2 hover:text-fg">
                      Module overview, quiz & assignment
                    </Link>
                  </li>
                  {m.lessons.map((l) => {
                    const p = lessons[l.key];
                    const active = l.key === currentKey;
                    const Icon = p?.completedAt ? CheckCircle2 : p ? CircleDot : Circle;
                    return (
                      <li key={l.key}>
                        <Link
                          href={`/learn/${l.key}`}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={cn("flex items-start gap-2 rounded-md px-2 py-1.5 text-[13px] leading-snug", active ? "bg-accent-soft font-medium text-accent" : "text-fg-2 hover:bg-surface-2 hover:text-fg")}
                        >
                          <Icon className={cn("mt-0.5 size-3.5 shrink-0", p?.completedAt ? "text-success" : p ? "text-accent" : "text-muted")} aria-label={p?.completedAt ? "Completed" : p ? "Started" : "Not started"} />
                          <span>{l.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
