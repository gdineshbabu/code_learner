"use client";

import { useCallback, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Circle, Eye, EyeOff, Lightbulb, Lock, Play, RotateCcw, XCircle, FlaskConical } from "lucide-react";
import type { CodeExercise, Exercise, SelfCheckExercise } from "@/types/content";
import type { RunResult } from "@/lib/code-execution/types";
import { runCode } from "@/lib/code-execution/run-code";
import { useLearning, useLearningHydrated } from "@/store/learning";
import { useSettings } from "@/store/settings";
import { Markdown } from "@/components/content/markdown";
import { CodeBlock } from "@/components/code/code-block";
import { LazyCodeEditor } from "@/components/code-editor/lazy-editor";
import { OutputPanel } from "@/components/code-editor/output-panel";
import { Badge, Button, DifficultyBadge } from "@/components/common/ui";
import { cn } from "@/lib/utils";

/** One exercise: statement, editor/answer, tests or checklist, progressive hints, gated solution. */
export function ExerciseCard({ exercise, globalId, context }: { exercise: Exercise; globalId: string; context?: string }) {
  const record = useLearning((s) => s.exercises[globalId]);
  const solved = Boolean(record?.solvedAt);
  // Remount stateful parts once saved progress has loaded, so saved code/hints are restored.
  const hydrated = useLearningHydrated();
  const k = hydrated ? "ready" : "loading";

  return (
    <article id={`exercise-${exercise.id}`} className={cn("scroll-mt-24 overflow-hidden rounded-xl border bg-surface", solved ? "border-success/40" : "border-line")}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
        <FlaskConical className="size-4 text-accent" aria-hidden />
        <h3 className="mr-auto font-semibold text-fg">{exercise.title}</h3>
        {context && <span className="text-xs text-muted">{context}</span>}
        <DifficultyBadge difficulty={exercise.difficulty} />
        {exercise.kind === "self-check" && <Badge>Self-check</Badge>}
        {solved && (
          <Badge tone="success">
            <CheckCircle2 className="size-3" />
            Solved
          </Badge>
        )}
      </header>
      <div className="space-y-4 px-4 py-4 sm:px-5">
        <Markdown source={exercise.prompt} />
        {exercise.requirements.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Requirements</p>
            <ul className="space-y-1 text-sm text-fg-2">
              {exercise.requirements.map((r) => (
                <li key={r} className="flex gap-2">
                  <Circle className="mt-1.5 size-2 shrink-0 fill-current text-muted" />
                  <Markdown source={r} className="[&_p]:text-fg-2" />
                </li>
              ))}
            </ul>
          </div>
        )}
        {(exercise.input || exercise.expectedOutput) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {exercise.input && <IOBox label="Input" value={exercise.input} />}
            {exercise.expectedOutput && <IOBox label="Expected output" value={exercise.expectedOutput} />}
          </div>
        )}
        {exercise.kind === "code" ? <CodeWorkspace key={`workspace-${k}`} exercise={exercise} globalId={globalId} /> : <SelfCheckWorkspace key={`workspace-${k}`} exercise={exercise} globalId={globalId} />}
        <HintsAndSolution key={`hints-${k}`} exercise={exercise} globalId={globalId} />
      </div>
    </article>
  );
}

function IOBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2/60 px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <pre className="mt-1 whitespace-pre-wrap font-mono text-[12.5px] text-fg">{value}</pre>
    </div>
  );
}

function CodeWorkspace({ exercise, globalId }: { exercise: CodeExercise; globalId: string }) {
  const lastCode = useLearning((s) => s.exercises[globalId]?.lastCode);
  const recordRun = useLearning((s) => s.recordExerciseRun);
  const fontSize = useSettings((s) => s.editorFontSize);
  const [code, setCode] = useState(lastCode ?? exercise.starter);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);

  const run = useCallback(async () => {
    setRunning(true);
    try {
      const r = await runCode({ language: exercise.language, code, tests: exercise.tests });
      setResult(r);
      const passed = Boolean(r.tests?.length) && r.tests!.every((t) => t.passed);
      recordRun(globalId, passed, code);
    } finally {
      setRunning(false);
    }
  }, [code, exercise, globalId, recordRun]);

  const tests = result?.tests;
  const passedCount = tests?.filter((t) => t.passed).length ?? 0;
  const allPassed = tests && tests.length > 0 && passedCount === tests.length;

  return (
    <div className="overflow-hidden rounded-lg border border-code-line bg-code">
      <div className="flex items-center gap-1 border-b border-code-line px-2 py-1.5">
        <span className="mr-auto px-1 font-mono text-[11px] text-[#8c97ab]">
          {exercise.language === "sql" ? "SQL · runs on the sample shop database" : `Your solution · ${exercise.language}`}
        </span>
        <button
          type="button"
          onClick={() => {
            setCode(exercise.starter);
            setResult(null);
          }}
          className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-[#8c97ab] hover:bg-white/5 hover:text-white"
          aria-label="Reset to starter code"
        >
          <RotateCcw className="size-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
        <motion.button whileTap={{ scale: 0.95 }} type="button" onClick={run} disabled={running} className="inline-flex h-6 items-center gap-1 rounded bg-[#5267c9] px-2.5 text-[11px] font-semibold text-white hover:bg-[#6176d6] disabled:opacity-60" title="Run tests (⌘/Ctrl + Enter)">
          <Play className="size-3" />
          {running ? "Running" : "Run tests"}
        </motion.button>
      </div>
      <LazyCodeEditor value={code} onChange={setCode} language={exercise.language} fontSize={fontSize} onRun={run} minHeight="160px" ariaLabel={`${exercise.title} solution editor`} />
      {(result?.logs.length || result?.error || result?.table || running) && <OutputPanel result={result} running={running} />}
      <div className="border-t border-code-line bg-surface px-3 py-3" aria-live="polite">
        <div className="mb-2 flex items-center gap-2 text-sm">
          <span className="font-medium text-fg">Tests</span>
          {tests && (
            <span className={cn("text-xs font-medium", allPassed ? "text-success" : "text-danger")}>
              {passedCount}/{tests.length} passing
            </span>
          )}
          {allPassed && (
            <motion.span initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="ml-auto text-xs font-semibold text-success">
              All tests pass. Exercise solved.
            </motion.span>
          )}
        </div>
        <ul className="space-y-1.5">
          {exercise.tests.map((t, i) => {
            const r = tests?.[i];
            const showDetail = r && (!t.hidden || r.passed);
            return (
              <li key={i} className="text-sm">
                <div className="flex items-start gap-2">
                  {!r ? <Circle className="mt-0.5 size-4 shrink-0 text-muted" /> : r.passed ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-fg-2">
                      {t.hidden && !r?.passed ? <span className="inline-flex items-center gap-1"><Lock className="size-3" />Hidden test: {t.description}</span> : t.description}
                    </p>
                    {!t.hidden && t.call && exercise.language !== "sql" && <code className="font-mono text-[11.5px] text-muted">{t.call}</code>}
                    {r && !r.passed && (
                      <div className="mt-1 rounded border border-line bg-surface-2 px-2 py-1 font-mono text-[11.5px]">
                        {showDetail || !t.hidden ? (
                          <>
                            <p className="whitespace-pre-wrap text-fg-2">
                              <span className="text-muted">expected </span>
                              {r.expected}
                            </p>
                            <p className="whitespace-pre-wrap text-danger">
                              <span className="text-muted">received </span>
                              {r.error ?? r.actual}
                            </p>
                          </>
                        ) : (
                          <p className="text-danger">{r.error ? r.error : "Failed (details hidden: think about edge cases)"}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function SelfCheckWorkspace({ exercise, globalId }: { exercise: SelfCheckExercise; globalId: string }) {
  const record = useLearning((s) => s.exercises[globalId]);
  const setChecklist = useLearning((s) => s.setChecklist);
  const recordRun = useLearning((s) => s.recordExerciseRun);
  const [answer, setAnswer] = useState(record?.lastCode ?? exercise.starter ?? "");
  const checked = new Set(record?.checked ?? []);

  function toggle(i: number) {
    const next = new Set(checked);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setChecklist(globalId, [...next], next.size === exercise.checklist.length);
  }

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">Your answer (saved locally)</span>
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          onBlur={() => answer !== (record?.lastCode ?? exercise.starter ?? "") && recordRun(globalId, false, answer)}
          rows={Math.min(16, Math.max(6, answer.split("\n").length + 1))}
          spellCheck={false}
          className="w-full rounded-lg border border-code-line bg-code px-3 py-2 font-mono text-[13px] leading-relaxed text-code-fg outline-none focus:border-accent"
          placeholder="Write your solution here, then check it against the criteria below."
        />
      </label>
      <div className="rounded-lg border border-line bg-surface-2/50 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Self-check criteria ({checked.size}/{exercise.checklist.length})
        </p>
        <ul className="space-y-1.5">
          {exercise.checklist.map((item, i) => (
            <li key={i}>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-fg-2">
                <input type="checkbox" checked={checked.has(i)} onChange={() => toggle(i)} className="mt-1 accent-[var(--success)]" />
                <Markdown source={item} className={cn("[&_p]:text-fg-2", checked.has(i) && "opacity-70")} />
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Tick a criterion only when your answer satisfies it. The exercise counts as solved when all are ticked.</p>
      </div>
    </div>
  );
}

function HintsAndSolution({ exercise, globalId }: { exercise: Exercise; globalId: string }) {
  const record = useLearning((s) => s.exercises[globalId]);
  const recordHint = useLearning((s) => s.recordHint);
  const viewSolution = useLearning((s) => s.viewSolution);
  const [hintsShown, setHintsShown] = useState(record?.hintsUsed ?? 0);
  const [showSolution, setShowSolution] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const attempted = (record?.attempts ?? 0) > 0 || Boolean(record?.checked?.length);
  const canReveal = attempted || hintsShown >= exercise.hints.length || Boolean(record?.solvedAt);

  return (
    <div className="space-y-3">
      {hintsShown > 0 && (
        <ol className="space-y-2">
          {exercise.hints.slice(0, hintsShown).map((h, i) => (
            <motion.li key={i} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" />
              <div className="min-w-0">
                <span className="text-xs font-semibold text-warning">Hint {i + 1}</span>
                <Markdown source={h} className="[&_p]:text-fg-2" />
              </div>
            </motion.li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {hintsShown < exercise.hints.length && (
          <Button
            size="sm"
            onClick={() => {
              const n = hintsShown + 1;
              setHintsShown(n);
              recordHint(globalId, n);
            }}
          >
            <Lightbulb className="size-3.5" />
            {hintsShown === 0 ? "Show a hint" : `Next hint (${hintsShown + 1}/${exercise.hints.length})`}
          </Button>
        )}
        {showSolution ? (
          <Button size="sm" variant="ghost" onClick={() => setShowSolution(false)}>
            <EyeOff className="size-3.5" />
            Hide solution
          </Button>
        ) : confirming ? (
          <span className="flex flex-wrap items-center gap-2 text-sm text-fg-2">
            Reveal the full solution?
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setShowSolution(true);
                setConfirming(false);
                viewSolution(globalId);
              }}
            >
              Yes, show it
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Keep trying
            </Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" disabled={!canReveal} onClick={() => setConfirming(true)} title={canReveal ? undefined : "Make an attempt or use all hints first"}>
            {canReveal ? <Eye className="size-3.5" /> : <Lock className="size-3.5" />}
            Solution
          </Button>
        )}
        {!canReveal && <span className="text-xs text-muted">Unlocks after your first attempt or all hints.</span>}
      </div>
      {showSolution && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3 rounded-lg border border-accent/25 bg-accent-soft/50 p-3">
          <CodeBlock code={exercise.solution} language={exercise.kind === "code" ? exercise.language : exercise.language} />
          <Markdown source={exercise.explanation} />
        </motion.div>
      )}
    </div>
  );
}
