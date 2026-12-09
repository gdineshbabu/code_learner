"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Markdown } from "@/components/content/markdown";
import { Card, LevelBadge } from "@/components/common/ui";
import { cn } from "@/lib/utils";
import type { InterviewQuestion } from "@/types/content";

interface Group {
  module: string;
  items: (InterviewQuestion & { lesson: string; href: string })[];
}

/** Interview questions aggregated from every lesson; answers hidden until revealed. */
export function InterviewPrep({ groups }: { groups: Group[] }) {
  const [moduleIdx, setModuleIdx] = useState(0);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const group = groups[moduleIdx];
  return (
    <Card className="overflow-hidden">
      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line p-2" role="tablist" aria-label="Interview questions by module">
        {groups.map((g, i) => (
          <button key={g.module} type="button" role="tab" aria-selected={i === moduleIdx} onClick={() => { setModuleIdx(i); setOpen(new Set()); }} className={cn("shrink-0 rounded-md px-2.5 py-1 text-xs font-medium", i === moduleIdx ? "bg-accent-soft text-accent" : "text-muted hover:bg-surface-2")}>
            {g.module} <span className="tabular-nums opacity-70">{g.items.length}</span>
          </button>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {group.items.map((q, i) => (
          <li key={`${q.lesson}-${i}`}>
            <button type="button" aria-expanded={open.has(i)} onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })} className="flex w-full items-start gap-2 px-4 py-3 text-left hover:bg-surface-2/60">
              <ChevronRight className={cn("mt-0.5 size-4 shrink-0 text-muted transition-transform", open.has(i) && "rotate-90")} />
              <span className="flex-1 text-sm font-medium text-fg">{q.question}</span>
              {q.level && <LevelBadge level={q.level} />}
            </button>
            {open.has(i) && (
              <div className="px-10 pb-4">
                <Markdown source={q.answer} />
                <Link href={q.href} className="mt-2 inline-block text-xs text-accent hover:underline">From: {q.lesson}</Link>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
