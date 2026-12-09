"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, Pause, Play, RotateCcw, StepForward, X } from "lucide-react";
import { StepNote, VizButton, VizFrame } from "../viz-kit";
import { cn } from "@/lib/utils";
import { LabeledSelect, Pill, type Tone } from "./_shared";

const STAGES = [
  { id: "lint", label: "Lint", ok: "ESLint and type-check pass.", fail: "Lint error: unused variable in src/api.ts." },
  { id: "test", label: "Unit tests", ok: "412 tests pass, coverage 87%.", fail: "3 tests failed in orders.spec.ts." },
  { id: "build", label: "Build", ok: "Image app:1.5.0 built and pushed to the registry.", fail: "Build failed: module not found." },
  { id: "scan", label: "Security scan", ok: "No critical CVEs in dependencies or image.", fail: "Critical CVE found in a base-image package." },
  { id: "staging", label: "Deploy staging", ok: "1.5.0 is live on staging; smoke tests pass.", fail: "Staging smoke test failed: /health returns 500." },
  { id: "approval", label: "Manual approval", ok: "Release approved.", fail: "Release rejected by the reviewer." },
  { id: "canary", label: "Canary 10%", ok: "Error rate and latency within SLO for 10% of traffic.", fail: "Canary error rate 4.2% > 1% threshold." },
  { id: "prod", label: "Production", ok: "Rolled out to 100% of traffic.", fail: "Post-deploy alarms fired during rollout." },
] as const;
type StageId = (typeof STAGES)[number]["id"];
type Status = "queued" | "running" | "waiting" | "passed" | "failed" | "blocked" | "rolledback";

interface Run { statuses: Status[]; idx: number; note: string; staging: string; prod: string; canary: number }

const OLD = "1.4.2";
const NEW = "1.5.0";
const fresh = (): Run => ({ statuses: STAGES.map(() => "queued"), idx: -1, note: "Pick a stage to fail (or none) and run the pipeline. Each stage is a gate: later stages only run if earlier ones pass.", staging: OLD, prod: OLD, canary: 0 });

function advance(r: Run, failAt: StageId | "none"): Run {
  const s = [...r.statuses];
  if (r.idx === -1) { s[0] = "running"; return { ...r, statuses: s, idx: 0, note: "Commit pushed: the pipeline starts with Lint." }; }
  const i = r.idx;
  const st = STAGES[i];
  if (s[i] !== "running") return r;
  if (st.id === "approval") { s[i] = "waiting"; return { ...r, statuses: s, note: "Paused at the approval gate. A human must approve before any production traffic sees the new version." }; }
  const fail = failAt === st.id;
  if (fail) {
    s[i] = st.id === "canary" || st.id === "prod" ? "rolledback" : "failed";
    for (let j = i + 1; j < s.length; j++) s[j] = "blocked";
    const rollback = st.id === "canary" || st.id === "prod";
    return {
      ...r, statuses: s, idx: s.length,
      staging: st.id === "staging" ? OLD : r.staging, canary: 0, prod: OLD,
      note: `${st.fail} ${rollback ? `Automatic rollback: traffic returns to ${OLD}, so users are protected.` : "The pipeline stops; nothing downstream runs, so the broken change never reaches users."}${i + 1 < s.length ? ` Blocked: ${STAGES.slice(i + 1).map((x) => x.label).join(", ")}.` : ""}`,
    };
  }
  s[i] = "passed";
  const next = { ...r, statuses: s, idx: i + 1, note: st.ok } as Run;
  if (st.id === "staging") next.staging = NEW;
  if (st.id === "canary") next.canary = 10;
  if (st.id === "prod") { next.prod = NEW; next.canary = 0; next.note += ` ${NEW} is fully released.`; }
  if (i + 1 < s.length) {
    s[i + 1] = "running";
    if (STAGES[i + 1].id === "canary") next.canary = 10;
  }
  return next;
}

const tone: Record<Status, Tone> = { queued: "neutral", running: "accent", waiting: "warning", passed: "success", failed: "danger", blocked: "neutral", rolledback: "danger" };
const label: Record<Status, string> = { queued: "queued", running: "running", waiting: "awaiting", passed: "passed", failed: "failed", blocked: "blocked", rolledback: "rolled back" };

export default function CicdPipeline() {
  const [failAt, setFailAt] = useState<StageId | "none">("none");
  const [run, setRun] = useState<Run>(fresh);
  const [auto, setAuto] = useState(false);
  const reduce = useReducedMotion();

  const done = run.idx >= STAGES.length;
  const waiting = run.statuses.includes("waiting");

  useEffect(() => {
    if (!auto || done || waiting) return;
    const t = setTimeout(() => setRun((r) => advance(r, failAt)), 900);
    return () => clearTimeout(t);
  }, [auto, done, waiting, run, failAt]);

  const decide = (approve: boolean) => {
    const i = STAGES.findIndex((s) => s.id === "approval");
    if (approve) {
      const s = [...run.statuses];
      s[i] = "passed";
      s[i + 1] = "running";
      setRun({ ...run, statuses: s, idx: i + 1, canary: 10, note: `Approved. Canary: ${NEW} receives 10% of production traffic while metrics are watched.` });
    } else {
      const s = run.statuses.map((x, j) => (j === i ? "failed" : j > i ? "blocked" : x)) as Status[];
      setRun({ ...run, statuses: s, idx: STAGES.length, note: `Rejected at the gate. Production stays on ${OLD}; staging keeps ${NEW} for further testing.` });
    }
  };

  return (
    <VizFrame
      title="CI/CD pipeline"
      description="Gated stages from commit to production, with canary and rollback."
      controls={
        <>
          <LabeledSelect label="Inject failure" value={failAt} onChange={(v) => { setFailAt(v); setRun(fresh()); setAuto(false); }} options={[{ value: "none", label: "none" }, ...STAGES.map((s) => ({ value: s.id, label: s.label }))]} />
          <VizButton variant="primary" onClick={() => {
              if (done) setRun(fresh());
              setAuto(done ? true : !auto);
            }} aria-label={auto && !done ? "Pause pipeline" : "Run pipeline"}>
            {auto && !done ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}run
          </VizButton>
          <VizButton onClick={() => setRun(advance(run, failAt))} disabled={done || waiting || auto} aria-label="Advance one stage"><StepForward className="size-3.5" /></VizButton>
          <VizButton onClick={() => { setRun(fresh()); setAuto(false); }} aria-label="Reset pipeline"><RotateCcw className="size-3.5" /></VizButton>
        </>
      }
      footer={
        <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs">
          <span>staging: <b className="text-fg">{run.staging}</b></span>
          <span>production: <b className="text-fg">{run.canary ? `${OLD} 90% · ${NEW} 10%` : run.prod}</b></span>
        </div>
      }
    >
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STAGES.map((st, i) => {
          const status = run.statuses[i];
          return (
            <li key={st.id} className={cn("relative rounded-lg border p-2", status === "running" || status === "waiting" ? "border-accent/60 bg-accent-soft/50" : status === "failed" || status === "rolledback" ? "border-danger/40 bg-danger-soft/40" : "border-line bg-surface-2/40", status === "blocked" && "opacity-60")}>
              <p className="flex items-center gap-1 text-[10px] text-muted"><span className="font-mono">{i + 1}</span>{i === 5 && <span>· gate</span>}</p>
              <p className={cn("text-xs font-medium text-fg", status === "blocked" && "line-through decoration-muted")}>{st.label}</p>
              <motion.div key={status} initial={reduce ? false : { opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="mt-1">
                <Pill tone={tone[status]}>{label[status]}</Pill>
              </motion.div>
              {status === "running" && !reduce && <motion.span className="absolute inset-x-2 bottom-1 h-0.5 origin-left rounded bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.3 }} />}
            </li>
          );
        })}
      </ol>
      {waiting && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-warning/40 bg-warning-soft/50 px-3 py-2">
          <span className="text-xs text-fg-2">Release {NEW} is waiting for approval.</span>
          <VizButton variant="primary" onClick={() => decide(failAt !== "approval")}><Check className="size-3.5" />approve</VizButton>
          <VizButton onClick={() => decide(false)}><X className="size-3.5" />reject</VizButton>
          {failAt === "approval" && <span className="text-[11px] text-muted">(failure injected: approval will be rejected)</span>}
        </div>
      )}
      <StepNote>{run.note}</StepNote>
    </VizFrame>
  );
}
