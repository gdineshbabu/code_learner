"use client";

import { useState } from "react";
import { ChevronRight, MessageSquareQuote } from "lucide-react";
import type { InterviewQuestion } from "@/types/content";
import { Markdown } from "@/components/content/markdown";
import { LevelBadge } from "@/components/common/ui";
import { cn } from "@/lib/utils";

export function InterviewList({ items }: { items: InterviewQuestion[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {items.map((q, i) => (
        <li key={i}>
          <button type="button" onClick={() => toggle(i)} aria-expanded={open.has(i)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
            <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-accent" />
            <span className="flex-1 text-sm font-medium text-fg">{q.question}</span>
            {q.level && <LevelBadge level={q.level} />}
            <ChevronRight className={cn("mt-0.5 size-4 shrink-0 text-muted transition-transform", open.has(i) && "rotate-90")} />
          </button>
          {open.has(i) && (
            <div className="border-t border-line bg-surface-2/40 px-11 py-3">
              <Markdown source={q.answer} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
