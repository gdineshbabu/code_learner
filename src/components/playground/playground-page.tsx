"use client";

import { useEffect, useState } from "react";
import { Database, Download, FileCode2 } from "lucide-react";
import type { RunnableLanguage } from "@/types/content";
import { Playground } from "@/components/code-editor/playground";
import { SQL_SCHEMA_SUMMARY } from "@/lib/code-execution/sql-seed";
import { preloadSql } from "@/lib/code-execution/run-sql";
import { cn } from "@/lib/utils";

const STARTERS: Record<RunnableLanguage, string> = {
  javascript: `// JavaScript playground: runs in an isolated sandbox.
// Press Run or ⌘/Ctrl + Enter. Top-level await works.

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

console.log("1. synchronous");
setTimeout(() => console.log("4. macrotask (timer)"), 0);
Promise.resolve().then(() => console.log("3. microtask (promise)"));
console.log("2. synchronous");

await wait(10);
console.table?.([{ language: "JavaScript", runtime: "Web Worker" }]);
console.log({ done: true, at: "after await" });
`,
  typescript: `// TypeScript playground: types are stripped, then the code runs.
interface User {
  id: number;
  name: string;
  role: "admin" | "member";
}

const users: User[] = [
  { id: 1, name: "Ada", role: "admin" },
  { id: 2, name: "Linus", role: "member" },
];

function byRole<R extends User["role"]>(list: User[], role: R): User[] {
  return list.filter((u) => u.role === role);
}

console.log(byRole(users, "admin").map((u) => u.name));
`,
  sql: `-- PostgreSQL playground (PGlite) on a sample shop database.
-- The database resets before every run. See the tables on the right.

SELECT c.name AS category,
       COUNT(p.id) AS products,
       ROUND(AVG(p.price), 2) AS avg_price
FROM categories c
LEFT JOIN products p ON p.category_id = c.id
GROUP BY c.name
ORDER BY products DESC, category;
`,
};

const DRAFT_KEY = "code-learner:playground";
const LANGS: { id: RunnableLanguage; label: string }[] = [
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "sql", label: "SQL" },
];

function readDrafts(): Partial<Record<RunnableLanguage, string>> {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function PlaygroundPage() {
  const [lang, setLang] = useState<RunnableLanguage>("javascript");
  const [drafts, setDrafts] = useState<Partial<Record<RunnableLanguage, string>> | null>(null);
  const [current, setCurrent] = useState<string>("");
  const [draftSaved, setDraftSaved] = useState<boolean | null>(null);

  useEffect(() => {
    const d = readDrafts();
    // Hydrate drafts from localStorage once mounted (not available during SSR).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDrafts(d);
  }, []);

  useEffect(() => {
    if (lang === "sql") preloadSql();
  }, [lang]);

  function saveDraft() {
    const next = { ...(drafts ?? {}), [lang]: current };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      setDrafts(next);
      setDraftSaved(true);
    } catch {
      setDraftSaved(false);
    }
  }

  function download() {
    const ext = { javascript: "js", typescript: "ts", sql: "sql" }[lang];
    const blob = new Blob([current], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `playground.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const initial = drafts?.[lang] ?? STARTERS[lang];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Language" className="flex gap-1 rounded-lg border border-line bg-surface p-1">
            {LANGS.map((l) => (
              <button key={l.id} role="tab" aria-selected={lang === l.id} type="button" onClick={() => { setLang(l.id); setDraftSaved(null); }} className={cn("h-8 rounded-md px-3 text-[13px] font-medium", lang === l.id ? "bg-accent-soft text-accent" : "text-muted hover:text-fg")}>
                {l.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs">
            {draftSaved === true && <span className="text-success">Draft saved in this browser</span>}
            {draftSaved === false && <span className="text-danger">Could not save: browser storage is unavailable</span>}
            <button type="button" onClick={saveDraft} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 font-medium text-fg hover:bg-surface-2"><FileCode2 className="size-3.5" />Save draft</button>
            <button type="button" onClick={download} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 font-medium text-fg hover:bg-surface-2"><Download className="size-3.5" />Download</button>
          </div>
        </div>
        {drafts === null ? (
          <div className="h-[420px] animate-pulse rounded-lg bg-code" />
        ) : (
          <TrackedPlayground key={`${lang}:${initial === STARTERS[lang] ? "starter" : "draft"}`} language={lang} initial={initial} onChange={setCurrent} />
        )}
      </div>
      <aside className="space-y-4">
        {lang === "sql" ? (
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-fg"><Database className="size-4 text-accent" />Sample database</p>
            <ul className="space-y-2.5 text-xs">
              {SQL_SCHEMA_SUMMARY.map((t) => (
                <li key={t.table}>
                  <p className="font-mono font-semibold text-fg">{t.table} <span className="font-sans font-normal text-muted">({t.rows} rows)</span></p>
                  <p className="font-mono text-muted">{t.columns}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 text-sm text-fg-2">
            <p className="mb-2 font-semibold text-fg">Sandbox rules</p>
            <ul className="list-disc space-y-1 pl-4 text-muted">
              <li>console.log/info/warn/error/table output appears below the editor.</li>
              <li>Timers, promises and top-level await work; runs stop after 4 seconds.</li>
              <li>No network, DOM, storage or imports, by design.</li>
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

/** Playground that reports its current code upward (for draft saving and download). */
function TrackedPlayground({ language, initial, onChange }: { language: RunnableLanguage; initial: string; onChange: (code: string) => void }) {
  useEffect(() => onChange(initial), [initial, onChange]);
  return <Playground initialCode={initial} language={language} title={`playground.${{ javascript: "js", typescript: "ts", sql: "sql" }[language]}`} minHeight="380px" onCodeChange={onChange} />;
}
