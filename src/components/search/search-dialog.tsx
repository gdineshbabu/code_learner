"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Bookmark, Code2, CornerDownLeft, FileText, FolderKanban, History, Layers, ListChecks, Search, Hash, X } from "lucide-react";
import type { SearchEntry, SearchKind } from "@/lib/search/types";
import { searchEntries } from "@/lib/search/search";
import { useLearning } from "@/store/learning";
import { cn } from "@/lib/utils";
import { lessonKeyToHref } from "@/lib/content/keys";

const KIND_META: Record<SearchKind, { label: string; icon: typeof BookOpen }> = {
  course: { label: "Courses", icon: BookOpen },
  module: { label: "Modules", icon: Layers },
  lesson: { label: "Lessons", icon: FileText },
  topic: { label: "Topics", icon: Hash },
  example: { label: "Code", icon: Code2 },
  exercise: { label: "Practice", icon: ListChecks },
  project: { label: "Projects", icon: FolderKanban },
  bookmark: { label: "Saved", icon: Bookmark },
};

const FILTERS: { label: string; kinds: SearchKind[] }[] = [
  { label: "All", kinds: [] },
  { label: "Courses", kinds: ["course", "module"] },
  { label: "Lessons", kinds: ["lesson", "topic"] },
  { label: "Code", kinds: ["example"] },
  { label: "Practice", kinds: ["exercise"] },
  { label: "Projects", kinds: ["project"] },
  { label: "Saved", kinds: ["bookmark"] },
];

const SUGGESTIONS = ["closures", "event loop", "useEffect", "promises", "indexes", "joins", "generics", "server components", "load balancing", "embeddings"];

let indexCache: SearchEntry[] | null = null;
let indexPromise: Promise<SearchEntry[]> | null = null;
function loadIndex(): Promise<SearchEntry[]> {
  if (indexCache) return Promise.resolve(indexCache);
  indexPromise ??= fetch("/search-index.json")
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<SearchEntry[]>;
    })
    .then((data) => (indexCache = data))
    .catch((err) => {
      indexPromise = null;
      throw err;
    });
  return indexPromise;
}

export function useSearchShortcut(open: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
}

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <AnimatePresence>{open && <SearchPanel onClose={onClose} />}</AnimatePresence>;
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(0);
  const [active, setActive] = useState(0);
  const [index, setIndex] = useState<SearchEntry[] | null>(indexCache);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const bookmarks = useLearning((s) => s.bookmarks);
  const recent = useLearning((s) => s.recentSearches);
  const addSearch = useLearning((s) => s.addSearch);

  useEffect(() => {
    inputRef.current?.focus();
    if (indexCache) return;
    let cancelled = false;
    loadIndex().then(
      (data) => !cancelled && setIndex(data),
      (err: Error) => !cancelled && setLoadError(`Search index could not be loaded (${err.message}).`),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const bookmarkEntries = useMemo<SearchEntry[]>(
    () =>
      bookmarks.map((b) => ({
        id: `b:${b.id}`,
        kind: "bookmark",
        title: b.title,
        context: `Saved · ${b.lessonTitle}`,
        href: lessonKeyToHref(b.lessonKey),
        text: b.code?.slice(0, 200),
      })),
    [bookmarks],
  );

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const kinds = new Set(FILTERS[filter].kinds);
    return searchEntries([...bookmarkEntries, ...(index ?? [])], query, kinds);
  }, [query, filter, index, bookmarkEntries]);

  const go = useCallback(
    (entry: SearchEntry) => {
      addSearch(query);
      onClose();
      router.push(entry.href);
    },
    [addSearch, onClose, query, router],
  );

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Tab" && !e.shiftKey && e.altKey) {
      e.preventDefault();
      setFilter((f) => (f + 1) % FILTERS.length);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-[10vh]" role="presentation">
      <motion.div className="absolute inset-0 bg-black/35" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        initial={{ opacity: 0, y: -8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.15 }}
        className="relative flex max-h-[75vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Search courses, lessons, code, exercises, projects…"
            className="h-12 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-muted"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="search-results"
            aria-activedescendant={results[active] ? `sr-${active}` : undefined}
            aria-autocomplete="list"
          />
          <button type="button" onClick={onClose} className="rounded p-1 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Close search">
            <X className="size-4" />
          </button>
        </div>
        <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line px-3 py-2" role="tablist" aria-label="Filter results">
          {FILTERS.map((f, i) => (
            <button
              key={f.label}
              role="tab"
              type="button"
              aria-selected={filter === i}
              onClick={() => {
                setFilter(i);
                setActive(0);
                inputRef.current?.focus();
              }}
              className={cn("shrink-0 rounded-md px-2.5 py-1 text-xs font-medium", filter === i ? "bg-accent-soft text-accent" : "text-muted hover:bg-surface-2 hover:text-fg")}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loadError && <p className="px-4 py-3 text-sm text-danger">{loadError}</p>}
          {!query.trim() ? (
            <div className="space-y-4 p-4">
              {recent.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted">
                    <History className="size-3.5" /> Recent searches
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((r) => (
                      <button key={r} type="button" onClick={() => setQuery(r)} className="rounded-md border border-line bg-surface-2 px-2 py-1 text-xs text-fg-2 hover:border-line-strong">
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="mb-2 text-xs font-medium text-muted">Suggestions</p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((r) => (
                    <button key={r} type="button" onClick={() => setQuery(r)} className="rounded-md border border-line px-2 py-1 text-xs text-fg-2 hover:border-line-strong">
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : !index && !loadError ? (
            <p className="px-4 py-6 text-center text-sm text-muted">Loading search index…</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">No results for “{query}”. Try a shorter or different term.</p>
          ) : (
            <ul id="search-results" ref={listRef} role="listbox" className="p-2">
              {results.map((r, i) => {
                const meta = KIND_META[r.kind];
                const Icon = meta.icon;
                return (
                  <li key={r.id} id={`sr-${i}`} role="option" aria-selected={i === active} data-index={i}>
                    <button
                      type="button"
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(r)}
                      className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", i === active ? "bg-accent-soft" : "hover:bg-surface-2")}
                    >
                      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted">
                        <Icon className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-fg">{r.title}</span>
                        <span className="block truncate text-xs text-muted">{r.context}</span>
                      </span>
                      <span className="hidden text-[11px] text-muted sm:inline">{meta.label}</span>
                      {i === active && <CornerDownLeft className="size-3.5 text-muted" aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="hidden items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-muted sm:flex">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
          <span className="ml-auto">{index ? `${index.length.toLocaleString()} items indexed locally` : ""}</span>
        </div>
      </motion.div>
    </div>
  );
}
