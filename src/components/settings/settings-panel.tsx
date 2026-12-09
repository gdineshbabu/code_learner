"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Database, Download, HardDrive, History, Monitor, Moon, ShieldAlert, Sun, Upload } from "lucide-react";
import { useSettings, DEFAULT_GOALS, type DailyGoals, type ThemePreference } from "@/store/settings";
import { useLearning, useLearningHydrated, type LearningData } from "@/store/learning";
import { useStorageStatus } from "@/lib/storage/persist";
import { buildBackup, clearSafetyBackup, downloadBackup, loadSafetyBackup, parseBackup, saveSafetyBackup, summarize, type BackupFile, type BackupSummary } from "@/lib/storage/backup";
import { Button } from "@/components/common/ui";
import { useIsClient } from "@/hooks/use-is-client";
import { cn, formatRelative } from "@/lib/utils";

function Section({ id, title, description, children }: { id?: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-base font-semibold text-fg">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2/50 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium", value === o.value ? "bg-surface text-fg shadow-sm ring-1 ring-line" : "text-muted hover:text-fg")}>
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  );
}

const learningSnapshot = (): LearningData => {
  const s = useLearning.getState();
  return { lessons: s.lessons, exercises: s.exercises, quizAttempts: s.quizAttempts, flashcards: s.flashcards, activity: s.activity, lastLesson: s.lastLesson, bookmarks: s.bookmarks, notes: s.notes, revision: s.revision, recentSearches: s.recentSearches };
};
const settingsSnapshot = () => {
  const { theme, name, goals, editorFontSize, reduceMotion, focusMode } = useSettings.getState();
  return { theme, name, goals, editorFontSize, reduceMotion, focusMode };
};

export function SettingsPanel() {
  const client = useIsClient();
  const s = useSettings();
  const theme = client ? s.theme : "system";

  return (
    <div className="space-y-5">
      <Section title="Appearance">
        <div className="space-y-4">
          <Row label="Theme">
            <Segmented<ThemePreference> label="Theme" value={theme} onChange={s.setTheme} options={[{ value: "light", label: "Light", icon: <Sun className="size-3.5" /> }, { value: "dark", label: "Dark", icon: <Moon className="size-3.5" /> }, { value: "system", label: "System", icon: <Monitor className="size-3.5" /> }]} />
          </Row>
          <Row label="Reduce motion" hint="System follows your operating system’s accessibility setting.">
            <Segmented label="Reduce motion" value={client ? s.reduceMotion : "system"} onChange={s.setReduceMotion} options={[{ value: "system", label: "System" }, { value: "on", label: "Reduce" }, { value: "off", label: "Full motion" }]} />
          </Row>
          <Row label="Focus mode" hint="Hides lesson sidebars for distraction-free reading. Press F in a lesson to toggle.">
            <Segmented label="Focus mode" value={client && s.focusMode ? "on" : "off"} onChange={(v) => s.setFocusMode(v === "on")} options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]} />
          </Row>
        </div>
      </Section>

      <Section title="Profile" description="Used only to greet you on the dashboard. Never leaves this browser.">
        <label className="block max-w-sm">
          <span className="mb-1 block text-sm text-fg-2">Display name</span>
          <input value={client ? s.name : ""} onChange={(e) => s.setName(e.target.value)} maxLength={60} placeholder="Your name" className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none focus:border-accent" />
        </label>
      </Section>

      <Section id="goals" title="Daily goals" description="Your dashboard tracks today’s progress against these targets. Set a goal to 0 to hide it.">
        <div className="grid gap-4 sm:grid-cols-2">
          {([
            ["lessons", "Lessons completed", 20],
            ["exercises", "Exercises solved", 50],
            ["quizzes", "Quizzes finished", 20],
            ["cards", "Flashcards reviewed", 200],
          ] as [keyof DailyGoals, string, number][]).map(([key, label, max]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-sm text-fg-2">{label}</span>
              <input type="number" min={0} max={max} value={client ? s.goals[key] : DEFAULT_GOALS[key]} onChange={(e) => s.setGoals({ [key]: Math.max(0, Math.min(max, Number(e.target.value) || 0)) })} className="h-9 w-28 rounded-lg border border-line bg-surface px-3 text-sm tabular-nums text-fg outline-none focus:border-accent" />
            </label>
          ))}
        </div>
      </Section>

      <Section title="Code editor">
        <Row label={`Font size: ${client ? s.editorFontSize : 14}px`}>
          <input type="range" min={11} max={22} value={client ? s.editorFontSize : 14} onChange={(e) => s.setEditorFontSize(Number(e.target.value))} className="w-56 accent-[var(--accent)]" aria-label="Editor font size" />
        </Row>
        <div className="mt-4 rounded-lg border border-line bg-surface-2/50 p-4 text-sm text-fg-2">
          <p className="mb-1.5 flex items-center gap-1.5 font-medium text-fg"><ShieldAlert className="size-4 text-accent" />How code runs</p>
          <ul className="list-disc space-y-1 pl-5 text-muted">
            <li>JavaScript and TypeScript run in an isolated Web Worker that is created for each run and destroyed afterwards.</li>
            <li>Network access (fetch, XHR, WebSocket), storage, the DOM and imports are disabled inside the sandbox.</li>
            <li>Runs are stopped after 4 seconds (SQL after 15), so infinite loops cannot freeze the page. Output is capped at 1,000 lines.</li>
            <li>TypeScript types are stripped before running (no type checking). SQL runs on an in-browser PostgreSQL (PGlite) that resets before every run.</li>
          </ul>
        </div>
      </Section>

      <StorageSection />
      <DataSection />
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-fg">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function StorageSection() {
  const st = useStorageStatus();
  const hydrated = useLearningHydrated();
  const backendLabel = { indexeddb: "IndexedDB", localstorage: "localStorage", memory: "Memory only (not saved)", unknown: "Detecting…" }[st.backend];
  return (
    <Section title="Storage" description="All progress is stored locally in this browser. Nothing is sent to a server.">
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-lg border border-line p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted"><HardDrive className="size-3.5" />Storage engine</dt>
          <dd className="mt-1 font-medium text-fg">{backendLabel}</dd>
        </div>
        <div className="rounded-lg border border-line p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted"><Database className="size-3.5" />Status</dt>
          <dd className={cn("mt-1 font-medium", st.state === "error" ? "text-danger" : "text-fg")}>{!hydrated ? "Loading…" : st.state === "error" ? "Save failed" : st.state === "saving" ? "Saving…" : st.lastSavedAt ? "All changes saved" : "Up to date"}</dd>
        </div>
        <div className="rounded-lg border border-line p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted"><History className="size-3.5" />Last saved</dt>
          <dd className="mt-1 font-medium text-fg">{st.lastSavedAt ? formatRelative(st.lastSavedAt) : "Not yet this session"}</dd>
        </div>
      </dl>
      {!st.persistent && <p className="mt-3 flex gap-2 rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm text-fg-2"><AlertTriangle className="size-4 shrink-0 text-warning" />This browser is blocking storage (for example, private browsing). Progress will be lost when you close the tab. Export a backup to keep it.</p>}
      {st.error && <p className="mt-3 flex gap-2 rounded-lg border border-danger/40 bg-danger-soft p-3 text-sm text-fg-2"><AlertTriangle className="size-4 shrink-0 text-danger" />{st.error}</p>}
    </Section>
  );
}

type Pending = { kind: "import"; backup: BackupFile; summary: BackupSummary; fileName: string } | { kind: "reset" } | null;

function DataSection() {
  const hydrated = useLearningHydrated();
  const replaceAll = useLearning((s) => s.replaceAll);
  const resetAll = useLearning((s) => s.resetAll);
  const replaceSettings = useSettings((s) => s.replaceSettings);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [safety, setSafety] = useState<BackupFile | null>(null);
  const current = useLearning((s) => s.lessons); // re-render summary when progress changes
  const summary = hydrated ? summarize(learningSnapshot()) : null;
  void current;

  useEffect(() => {
    let alive = true;
    loadSafetyBackup().then((b) => alive && setSafety(b));
    return () => {
      alive = false;
    };
  }, []);

  function exportNow() {
    downloadBackup(buildBackup(settingsSnapshot(), learningSnapshot()));
    setMessage({ tone: "success", text: "Backup downloaded. Keep the file somewhere safe; you can import it on any browser." });
  }

  async function onFile(file: File) {
    setMessage(null);
    try {
      const backup = parseBackup(await file.text());
      setPending({ kind: "import", backup, summary: summarize(backup.learning), fileName: file.name });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not read this file." });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function snapshotBeforeChange() {
    const snap = buildBackup(settingsSnapshot(), learningSnapshot());
    const ok = await saveSafetyBackup(snap);
    if (ok) setSafety(snap);
    return ok;
  }

  async function confirm() {
    if (!pending) return;
    const backedUp = await snapshotBeforeChange();
    if (pending.kind === "import") {
      replaceAll(pending.backup.learning);
      replaceSettings(pending.backup.settings);
      setMessage({ tone: "success", text: `Imported ${pending.fileName}.${backedUp ? " Your previous data was kept as a restore point below." : ""}` });
    } else {
      resetAll();
      setMessage({ tone: "success", text: `All learning progress was reset.${backedUp ? " A restore point was kept below in case this was a mistake." : ""}` });
    }
    setPending(null);
    setConfirmText("");
  }

  function restoreSafety() {
    if (!safety) return;
    replaceAll(safety.learning);
    replaceSettings(safety.settings);
    setMessage({ tone: "success", text: `Restored data from ${new Date(safety.exportedAt).toLocaleString()}.` });
    clearSafetyBackup();
    setSafety(null);
  }

  return (
    <Section id="data" title="Backup and data" description="Export your progress to a file, move it to another browser, or start over.">
      {summary && (
        <p className="mb-4 text-sm text-muted">
          Currently stored: {summary.completedLessons} completed lessons, {summary.solvedExercises} solved exercises, {summary.quizAttempts} quiz attempts, {summary.flashcards} reviewed flashcards, {summary.bookmarks} bookmarks and {summary.notes} notes.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={exportNow} disabled={!hydrated}><Download className="size-4" />Export backup</Button>
        <Button onClick={() => fileRef.current?.click()} disabled={!hydrated}><Upload className="size-4" />Import backup</Button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Choose backup file" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <Button variant="danger" onClick={() => { setPending({ kind: "reset" }); setMessage(null); }} disabled={!hydrated}><AlertTriangle className="size-4" />Reset progress</Button>
      </div>

      {message && (
        <p role="status" className={cn("mt-4 flex gap-2 rounded-lg border p-3 text-sm", message.tone === "success" ? "border-success/40 bg-success-soft text-fg-2" : "border-danger/40 bg-danger-soft text-fg-2")}>
          {message.tone === "success" ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : <AlertTriangle className="size-4 shrink-0 text-danger" />}
          {message.text}
        </p>
      )}

      {pending && (
        <div role="alertdialog" aria-labelledby="confirm-title" className="mt-4 rounded-lg border border-warning/50 bg-warning-soft p-4 text-sm">
          <p id="confirm-title" className="font-semibold text-fg">{pending.kind === "import" ? `Replace your data with “${pending.fileName}”?` : "Reset all learning progress?"}</p>
          {pending.kind === "import" ? (
            <p className="mt-1 text-fg-2">
              The backup (exported {new Date(pending.backup.exportedAt).toLocaleString()}) contains {pending.summary.completedLessons} completed lessons, {pending.summary.solvedExercises} solved exercises, {pending.summary.quizAttempts} quiz attempts, {pending.summary.bookmarks} bookmarks and {pending.summary.notes} notes. It will replace everything currently stored.
            </p>
          ) : (
            <>
              <p className="mt-1 text-fg-2">This removes lesson progress, exercises, quiz history, flashcards, bookmarks, notes and activity. Settings are kept. Type <strong>RESET</strong> to confirm.</p>
              <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} aria-label="Type RESET to confirm" className="mt-2 h-9 w-40 rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none focus:border-accent" />
            </>
          )}
          <p className="mt-2 text-xs text-muted">A restore point of your current data is saved automatically first.</p>
          <div className="mt-3 flex gap-2">
            <Button variant={pending.kind === "reset" ? "danger" : "primary"} size="sm" onClick={confirm} disabled={pending.kind === "reset" && confirmText !== "RESET"}>
              {pending.kind === "import" ? "Replace my data" : "Reset everything"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setPending(null); setConfirmText(""); }}>Cancel</Button>
          </div>
        </div>
      )}

      {safety && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface-2/50 p-3 text-sm">
          <History className="size-4 text-muted" />
          <span className="flex-1 text-fg-2">Restore point from {new Date(safety.exportedAt).toLocaleString()} ({summarize(safety.learning).completedLessons} completed lessons).</span>
          <Button size="sm" onClick={() => downloadBackup(safety, "code-learner-restore-point")}>Download</Button>
          <Button size="sm" onClick={restoreSafety}>Restore</Button>
        </div>
      )}
    </Section>
  );
}
