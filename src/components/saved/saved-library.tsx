"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Code2, Download, NotebookPen, Repeat, Search, Trash2 } from "lucide-react";
import { useLearning, useLearningHydrated } from "@/store/learning";
import { useCatalog } from "@/components/layout/catalog-provider";
import { CodeBlock } from "@/components/code/code-block";
import { Badge, Button, EmptyState, Skeleton } from "@/components/common/ui";
import type { CodeLanguage } from "@/types/content";
import { cn, formatRelative } from "@/lib/utils";

type Tab = "lessons" | "snippets" | "notes" | "revision";

export function SavedLibrary() {
  const hydrated = useLearningHydrated();
  const bookmarks = useLearning((s) => s.bookmarks);
  const notes = useLearning((s) => s.notes);
  const revision = useLearning((s) => s.revision);
  const removeBookmark = useLearning((s) => s.removeBookmark);
  const setNote = useLearning((s) => s.setNote);
  const toggleRevision = useLearning((s) => s.toggleRevision);
  const { lessonByKey } = useCatalog();
  const [tab, setTab] = useState<Tab>("lessons");
  const [q, setQ] = useState("");

  const lessonBookmarks = bookmarks.filter((b) => b.kind === "lesson");
  const snippets = bookmarks.filter((b) => b.kind === "code");
  const noteList = useMemo(() => Object.entries(notes).filter(([, n]) => n.text.trim()).sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt)), [notes]);
  const revisionList = Object.entries(revision).sort((a, b) => b[1].localeCompare(a[1]));
  const query = q.trim().toLowerCase();
  const match = (...parts: (string | undefined)[]) => !query || parts.join(" ").toLowerCase().includes(query);
  const where = (key: string) => {
    const l = lessonByKey.get(key);
    return l ? `${l.course.shortTitle} · ${l.module.title}` : "Lesson no longer available";
  };
  const titleOf = (key: string) => lessonByKey.get(key)?.lesson.title ?? key;

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count: number }[] = [
    { id: "lessons", label: "Bookmarked lessons", icon: <Bookmark className="size-4" />, count: lessonBookmarks.length },
    { id: "snippets", label: "Saved snippets", icon: <Code2 className="size-4" />, count: snippets.length },
    { id: "notes", label: "Notes", icon: <NotebookPen className="size-4" />, count: noteList.length },
    { id: "revision", label: "Revision list", icon: <Repeat className="size-4" />, count: revisionList.length },
  ];

  function exportNotes() {
    const md = noteList.map(([key, n]) => `## ${titleOf(key)}\n_${where(key)} · updated ${new Date(n.updatedAt).toLocaleString()}_\n\n${n.text}\n`).join("\n");
    const blob = new Blob([`# My notes\n\n${md}`], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `code-learner-notes-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!hydrated) return <div className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Saved items" className="flex flex-wrap gap-1 rounded-lg border border-line bg-surface p-1">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => setTab(t.id)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium", tab === t.id ? "bg-accent-soft text-accent" : "text-muted hover:text-fg")}>
              {t.icon}{t.label}<span className="tabular-nums text-xs opacity-70">{t.count}</span>
            </button>
          ))}
        </div>
        <label className="relative ml-auto">
          <span className="sr-only">Filter saved items</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" className="h-9 w-48 rounded-lg border border-line bg-surface pl-8 pr-3 text-sm text-fg outline-none focus:border-accent" />
        </label>
      </div>

      <div role="tabpanel">
        {tab === "lessons" &&
          (lessonBookmarks.length === 0 ? (
            <EmptyState icon={<Bookmark className="size-6" />} title="No bookmarked lessons">Use the Bookmark button in a lesson’s side panel to keep it here.</EmptyState>
          ) : (
            <ul className="grid gap-2 md:grid-cols-2">
              {lessonBookmarks.filter((b) => match(b.title, where(b.lessonKey))).map((b) => (
                <li key={b.id} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                  <Bookmark className="mt-0.5 size-4 shrink-0 text-accent" />
                  <Link href={`/learn/${b.lessonKey}`} className="min-w-0 flex-1">
                    <span className="block font-medium text-fg hover:text-accent">{b.title}</span>
                    <span className="block text-xs text-muted">{where(b.lessonKey)} · saved {formatRelative(b.createdAt)}</span>
                  </Link>
                  <Button size="sm" variant="ghost" onClick={() => removeBookmark(b.id)} aria-label={`Remove bookmark ${b.title}`}><Trash2 className="size-3.5" /></Button>
                </li>
              ))}
            </ul>
          ))}

        {tab === "snippets" &&
          (snippets.length === 0 ? (
            <EmptyState icon={<Code2 className="size-6" />} title="No saved snippets">Click Save on any code example to collect it here for quick reference.</EmptyState>
          ) : (
            <ul className="space-y-5">
              {snippets.filter((b) => match(b.title, b.lessonTitle, b.code)).map((b) => (
                <li key={b.id}>
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span className="font-medium text-fg">{b.title}</span>
                    <Link href={`/learn/${b.lessonKey}`} className="text-xs text-muted hover:text-accent">from {b.lessonTitle}</Link>
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => removeBookmark(b.id)} aria-label={`Remove snippet ${b.title}`}><Trash2 className="size-3.5" />Remove</Button>
                  </div>
                  <CodeBlock code={b.code ?? ""} language={(b.language ?? "javascript") as CodeLanguage} />
                </li>
              ))}
            </ul>
          ))}

        {tab === "notes" &&
          (noteList.length === 0 ? (
            <EmptyState icon={<NotebookPen className="size-6" />} title="No notes yet">Every lesson has a Quick notes box in its side panel. Notes are saved on this device.</EmptyState>
          ) : (
            <div className="space-y-3">
              <div className="flex justify-end"><Button size="sm" onClick={exportNotes}><Download className="size-3.5" />Export as Markdown</Button></div>
              <ul className="space-y-3">
                {noteList.filter(([key, n]) => match(n.text, titleOf(key))).map(([key, n]) => (
                  <li key={key} className="rounded-xl border border-line bg-surface p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Link href={`/learn/${key}`} className="font-medium text-fg hover:text-accent">{titleOf(key)}</Link>
                      <span className="text-xs text-muted">{where(key)} · {formatRelative(n.updatedAt)}</span>
                      <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setNote(key, "")} aria-label="Delete note"><Trash2 className="size-3.5" /></Button>
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-fg-2">{n.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}

        {tab === "revision" &&
          (revisionList.length === 0 ? (
            <EmptyState icon={<Repeat className="size-6" />} title="Revision list is empty">Mark lessons with “Revise later” and they will appear here and in Practice → Revision.</EmptyState>
          ) : (
            <ul className="grid gap-2 md:grid-cols-2">
              {revisionList.filter(([key]) => match(titleOf(key))).map(([key, at]) => (
                <li key={key} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                  <Repeat className="mt-0.5 size-4 shrink-0 text-warning" />
                  <Link href={`/learn/${key}`} className="min-w-0 flex-1">
                    <span className="block font-medium text-fg hover:text-accent">{titleOf(key)}</span>
                    <span className="block text-xs text-muted">{where(key)} · added {formatRelative(at)}</span>
                  </Link>
                  <Badge tone="warning">Revise</Badge>
                  <Button size="sm" variant="ghost" onClick={() => toggleRevision(key)} aria-label="Remove from revision list"><Trash2 className="size-3.5" /></Button>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </div>
  );
}
