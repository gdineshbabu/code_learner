"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, Focus, NotebookPen, Repeat, Search } from "lucide-react";
import { useLearning } from "@/store/learning";
import { useSettings } from "@/store/settings";
import { Button, ProgressBar } from "@/components/common/ui";
import { cn, formatDuration, formatRelative } from "@/lib/utils";
import type { TocItem } from "./lesson-content";

interface RailProps {
  lessonKey: string;
  title: string;
  courseTitle: string;
  toc: TocItem[];
  keyConcepts: string[];
  onNavigate?: () => void;
}

/** Right rail: contents, key concepts, progress, bookmark/revision, search in lesson, quick notes. */
export function LessonRail({ lessonKey, title, toc, keyConcepts, onNavigate }: RailProps) {
  const progress = useLearning((s) => s.lessons[lessonKey]);
  const bookmarked = useLearning((s) => s.bookmarks.some((b) => b.id === lessonKey));
  const revision = useLearning((s) => Boolean(s.revision[lessonKey]));
  const toggleBookmark = useLearning((s) => s.toggleBookmark);
  const toggleRevision = useLearning((s) => s.toggleRevision);
  const focusMode = useSettings((s) => s.focusMode);
  const setFocusMode = useSettings((s) => s.setFocusMode);
  const active = useActiveSection(toc);

  return (
    <div className="space-y-5 p-4 text-sm">
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-fg">Lesson progress</span>
          <span className="tabular-nums text-muted">{Math.round((progress?.scroll ?? 0) * 100)}% read</span>
        </div>
        <ProgressBar value={(progress?.scroll ?? 0) * 100} tone={progress?.completedAt ? "success" : "accent"} label="Reading progress" />
        <p className="mt-1.5 text-[11px] text-muted">
          {progress?.completedAt ? `Completed ${formatRelative(progress.completedAt)}` : "Not completed yet"}
          {progress?.seconds ? ` · ${formatDuration(progress.seconds)} spent` : ""}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant={bookmarked ? "primary" : "secondary"} aria-pressed={bookmarked} onClick={() => toggleBookmark({ id: lessonKey, kind: "lesson", lessonKey, lessonTitle: title, title })}>
          {bookmarked ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
          {bookmarked ? "Bookmarked" : "Bookmark"}
        </Button>
        <Button size="sm" variant={revision ? "primary" : "secondary"} aria-pressed={revision} onClick={() => toggleRevision(lessonKey)}>
          <Repeat className="size-3.5" />
          {revision ? "In revision" : "Revise later"}
        </Button>
        <Button size="sm" variant={focusMode ? "primary" : "ghost"} aria-pressed={focusMode} onClick={() => setFocusMode(!focusMode)} title="Hide navigation for distraction-free reading (F)">
          <Focus className="size-3.5" />
          Focus
        </Button>
      </div>

      <LessonSearch onNavigate={onNavigate} />

      <nav aria-label="On this page">
        <p className="mb-2 text-xs font-semibold text-fg">On this page</p>
        <ul className="space-y-0.5 border-l border-line">
          {toc.map((t) => (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                onClick={onNavigate}
                className={cn(
                  "-ml-px block border-l py-1 text-[12.5px] leading-snug transition-colors",
                  t.depth === 2 ? "pl-6" : "pl-3",
                  active === t.id ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:text-fg",
                )}
              >
                {t.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {keyConcepts.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-fg">Key concepts</p>
          <div className="flex flex-wrap gap-1.5">
            {keyConcepts.map((k) => (
              <span key={k} className="rounded-md border border-line bg-surface-2 px-2 py-0.5 text-[11.5px] text-fg-2">
                {k}
              </span>
            ))}
          </div>
        </div>
      )}

      <QuickNotes lessonKey={lessonKey} />
    </div>
  );
}

function useActiveSection(toc: TocItem[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = toc.map((t) => document.getElementById(t.id)).filter((e): e is HTMLElement => Boolean(e));
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        }
        const order = toc.map((t) => t.id).filter((id) => visible.has(id));
        if (order.length) setActive(order[order.length - 1] === order[0] ? order[0] : order[0]);
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [toc]);
  return active;
}

function LessonSearch({ onNavigate }: { onNavigate?: () => void }) {
  const [q, setQ] = useState("");
  const [matches, setMatches] = useState<{ id: string; title: string; snippet: string }[]>([]);

  useEffect(() => {
    const query = q.trim().toLowerCase();
    const t = setTimeout(() => {
      if (query.length < 2) {
        setMatches([]);
        return;
      }
      const sections = Array.from(document.querySelectorAll<HTMLElement>("#lesson-article [data-lesson-section]"));
      const found: { id: string; title: string; snippet: string }[] = [];
      for (const s of sections) {
        const text = s.innerText;
        const idx = text.toLowerCase().indexOf(query);
        if (idx === -1) continue;
        const title = s.querySelector("h2, h3")?.textContent?.replace(/^\d+/, "").trim() ?? s.id;
        const start = Math.max(0, idx - 30);
        found.push({ id: s.id, title, snippet: (start > 0 ? "…" : "") + text.slice(start, idx + query.length + 50).replace(/\s+/g, " ") + "…" });
      }
      setMatches(found.slice(0, 12));
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Search within this lesson</span>
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search in this lesson" className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-2 text-[12.5px] text-fg outline-none placeholder:text-muted focus:border-accent" />
      </label>
      {q.trim().length >= 2 && (
        <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto" aria-live="polite">
          {matches.length === 0 ? (
            <li className="text-xs text-muted">No matches.</li>
          ) : (
            matches.map((m) => (
              <li key={m.id}>
                <a href={`#${m.id}`} onClick={onNavigate} className="block rounded-md px-2 py-1.5 hover:bg-surface-2">
                  <span className="block text-xs font-medium text-fg">{m.title}</span>
                  <span className="block text-[11px] text-muted">{m.snippet}</span>
                </a>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

function QuickNotes({ lessonKey }: { lessonKey: string }) {
  const saved = useLearning((s) => s.notes[lessonKey]);
  const setNote = useLearning((s) => s.setNote);
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved?.text ?? "";
  const dirty = draft !== null && draft !== (saved?.text ?? "");

  // Autosave shortly after typing stops.
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      setNote(lessonKey, draft ?? "");
      setDraft(null);
    }, 800);
    return () => clearTimeout(t);
  }, [dirty, draft, lessonKey, setNote]);

  const status = useMemo(() => (dirty ? "Typing…" : saved ? `Saved ${formatRelative(saved.updatedAt)}` : "Notes are saved on this device"), [dirty, saved]);

  return (
    <div>
      <label htmlFor="quick-notes" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-fg">
        <NotebookPen className="size-3.5" />
        Quick notes
      </label>
      <textarea
        id="quick-notes"
        value={value}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (dirty) {
            setNote(lessonKey, draft ?? "");
            setDraft(null);
          }
        }}
        rows={6}
        placeholder="Write what clicked, what confused you, questions to revisit…"
        className="w-full resize-y rounded-md border border-line bg-surface px-2.5 py-2 text-[12.5px] leading-relaxed text-fg outline-none placeholder:text-muted focus:border-accent"
      />
      <p className="mt-1 text-[11px] text-muted" aria-live="polite">{status}</p>
    </div>
  );
}
