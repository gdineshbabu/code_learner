"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { useLearning } from "@/store/learning";
import { useStorageStatus } from "@/lib/storage/persist";
import { cn } from "@/lib/utils";
import type { LessonLink } from "@/lib/content/catalog";

/** Mark-complete toggle and previous/next navigation (also Alt+←/→). */
export function LessonActions({ lessonKey, prev, next }: { lessonKey: string; prev?: LessonLink; next?: LessonLink }) {
  const done = useLearning((s) => Boolean(s.lessons[lessonKey]?.completedAt));
  const setComplete = useLearning((s) => s.setLessonComplete);
  const saveState = useStorageStatus((s) => s.state);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable || t.closest(".cm-editor"))) return;
      if (e.altKey && e.key === "ArrowRight" && next) router.push(next.href);
      if (e.altKey && e.key === "ArrowLeft" && prev) router.push(prev.href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, router]);

  return (
    <div className="mt-12 space-y-4 border-t border-line pt-8">
      <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-surface p-5 text-center">
        <p className="text-sm text-fg-2">{done ? "You’ve completed this lesson." : "Finished reading and practising?"}</p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => setComplete(lessonKey, !done)}
          aria-pressed={done}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors",
            done ? "border border-success/40 bg-success-soft text-success hover:bg-success-soft/70" : "bg-accent text-accent-fg hover:bg-accent-hover",
          )}
        >
          {done ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
          {done ? "Completed (click to undo)" : "Mark as completed"}
        </motion.button>
        {saveState === "error" && <p className="text-xs text-danger">Progress could not be saved to this browser. See the notice at the top of the page.</p>}
      </div>
      <nav aria-label="Lesson navigation" className="grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link href={prev.href} className="group rounded-xl border border-line bg-surface p-4 hover:border-accent/40">
            <span className="flex items-center gap-1 text-xs text-muted"><ArrowLeft className="size-3.5" />Previous</span>
            <span className="mt-1 block text-sm font-medium text-fg group-hover:text-accent">{prev.title}</span>
            <span className="text-xs text-muted">{prev.moduleTitle}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={next.href} className="group rounded-xl border border-line bg-surface p-4 text-right hover:border-accent/40">
            <span className="flex items-center justify-end gap-1 text-xs text-muted">Next<ArrowRight className="size-3.5" /></span>
            <span className="mt-1 block text-sm font-medium text-fg group-hover:text-accent">{next.title}</span>
            <span className="text-xs text-muted">{next.moduleTitle}</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
