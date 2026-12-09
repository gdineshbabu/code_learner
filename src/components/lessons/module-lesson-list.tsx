"use client";

import Link from "next/link";
import { CheckCircle2, Circle, CircleDot, Clock } from "lucide-react";
import type { Level } from "@/types/content";
import { useLearning } from "@/store/learning";
import { LevelBadge } from "@/components/common/ui";
import { cn } from "@/lib/utils";

export function ModuleLessonList({ lessons }: { lessons: { key: string; title: string; summary: string; minutes: number; level: Level }[] }) {
  const progress = useLearning((s) => s.lessons);
  return (
    <ol className="space-y-2">
      {lessons.map((l, i) => {
        const p = progress[l.key];
        const Icon = p?.completedAt ? CheckCircle2 : p ? CircleDot : Circle;
        return (
          <li key={l.key}>
            <Link href={`/learn/${l.key}`} className="group flex gap-3 rounded-xl border border-line bg-surface p-4 hover:border-accent/40">
              <Icon className={cn("mt-0.5 size-5 shrink-0", p?.completedAt ? "text-success" : p ? "text-accent" : "text-muted")} aria-label={p?.completedAt ? "Completed" : p ? "Started" : "Not started"} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-fg group-hover:text-accent">
                  <span className="mr-2 font-mono text-xs text-muted">{i + 1}.</span>
                  {l.title}
                </p>
                <p className="mt-0.5 text-sm text-muted">{l.summary}</p>
              </div>
              <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                <LevelBadge level={l.level} />
                <span className="inline-flex items-center gap-1 text-xs text-muted"><Clock className="size-3" />{l.minutes}m</span>
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
