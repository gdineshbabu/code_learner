"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CheckCircle2, ChevronDown, Circle, CircleDot, Clock } from "lucide-react";
import { useLearning, useLearningHydrated } from "@/store/learning";
import { ButtonLink, Card, LevelBadge, ProgressBar } from "@/components/common/ui";
import { formatDuration, cn } from "@/lib/utils";
import { lessonKeyToHref } from "@/lib/content/keys";
import type { Level } from "@/types/content";

export function CourseProgressSummary({ courseSlug, lessonKeys, startHref }: { courseSlug: string; lessonKeys: string[]; startHref?: string }) {
  const lessons = useLearning((s) => s.lessons);
  const hydrated = useLearningHydrated();
  const done = lessonKeys.filter((k) => lessons[k]?.completedAt).length;
  const seconds = lessonKeys.reduce((n, k) => n + (lessons[k]?.seconds ?? 0), 0);
  const pct = lessonKeys.length ? Math.round((done / lessonKeys.length) * 100) : 0;
  const lastVisited = lessonKeys
    .filter((k) => lessons[k])
    .sort((a, b) => (lessons[b].visitedAt > lessons[a].visitedAt ? 1 : -1))[0];
  const nextIncomplete = lessonKeys.find((k) => !lessons[k]?.completedAt);
  const resumeHref = lastVisited ? lessonKeyToHref(nextIncomplete ?? lastVisited) : startHref;

  return (
    <Card className="self-start p-5" aria-label={`${courseSlug} progress`}>
      <p className="text-xs font-medium text-muted">Your progress</p>
      {hydrated ? (
        <>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-fg">{pct}%</p>
          <ProgressBar value={pct} className="mt-2" tone={pct === 100 ? "success" : "accent"} label="Course progress" />
          <p className="mt-2 text-xs text-muted">
            {done} of {lessonKeys.length} lessons · {formatDuration(seconds)} spent
          </p>
        </>
      ) : (
        <div className="mt-2 h-14 animate-pulse rounded bg-surface-3" />
      )}
      {resumeHref && (
        <ButtonLink href={resumeHref} variant="primary" className="mt-4 w-full">
          {hydrated && lastVisited ? (pct === 100 ? "Review course" : "Continue") : "Start course"} <ArrowRight className="size-4" />
        </ButtonLink>
      )}
    </Card>
  );
}

interface OutlineLesson {
  key: string;
  title: string;
  minutes: number;
  href: string;
  level: Level;
}

export function ModuleOutline({ index, href, title, level, lessons }: { index: number; href: string; moduleKey: string; title: string; level: Level; lessons: OutlineLesson[] }) {
  const progress = useLearning((s) => s.lessons);
  const [open, setOpen] = useState(index === 1);
  const done = lessons.filter((l) => progress[l.key]?.completedAt).length;
  const minutes = lessons.reduce((n, l) => n + l.minutes, 0);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums", done === lessons.length && lessons.length ? "border-success/40 bg-success-soft text-success" : "border-line bg-surface-2 text-fg-2")}>
          {String(index).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <Link href={href} className="font-medium text-fg hover:text-accent">{title}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <LevelBadge level={level} />
            <span>{lessons.length} lessons</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-3" />{formatDuration(minutes * 60)}</span>
            {done > 0 && <span className="tabular-nums">{done}/{lessons.length} done</span>}
          </div>
          {done > 0 && <ProgressBar value={(done / lessons.length) * 100} className="mt-2 max-w-xs" tone={done === lessons.length ? "success" : "accent"} label={`${title} progress`} />}
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${title}`} className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg">
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden border-t border-line">
            {lessons.map((l) => {
              const p = progress[l.key];
              const Icon = p?.completedAt ? CheckCircle2 : p ? CircleDot : Circle;
              return (
                <li key={l.key}>
                  <Link href={l.href} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2">
                    <Icon className={cn("size-4 shrink-0", p?.completedAt ? "text-success" : p ? "text-accent" : "text-muted")} aria-label={p?.completedAt ? "Completed" : p ? "In progress" : "Not started"} />
                    <span className="flex-1 text-fg-2">{l.title}</span>
                    <span className="text-xs text-muted">{l.minutes}m</span>
                  </Link>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </Card>
  );
}
