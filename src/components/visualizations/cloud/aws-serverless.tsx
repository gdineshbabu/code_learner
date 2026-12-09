"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Lane, Segmented, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Pill, Toggle, type Tone } from "./_shared";

type Flow = "api" | "s3" | "sqs";

/* ---------- API Gateway → Lambda → DynamoDB: execution environment pool ---------- */

interface Env {
  id: number;
  invocations: number;
}
interface Invocation {
  n: number;
  env: number | null;
  kind: "cold" | "warm" | "throttled";
  ms: number;
}
const INIT_MS = 320;
const HANDLER_MS = 45;

function ApiFlow() {
  const reduce = useReducedMotion();
  const [limit, setLimit] = useState(3);
  const [envs, setEnvs] = useState<Env[]>([]);
  const [log, setLog] = useState<Invocation[]>([]);
  const [note, setNote] = useState("Send a request. The first one has no execution environment yet, so Lambda must cold start.");

  /** `count` requests arrive at the same moment; each needs its own environment. */
  const burst = (count: number) => {
    const next = envs.map((e) => ({ ...e }));
    const added: Invocation[] = [];
    let n = log.length ? log[0].n : 0;
    let cold = 0;
    let warm = 0;
    let throttled = 0;
    for (let i = 0; i < count; i++) {
      n += 1;
      // Environments used earlier in this burst are busy; anything else is idle and warm.
      const idle = next.find((e) => !added.some((a) => a.env === e.id));
      if (idle) {
        idle.invocations += 1;
        added.push({ n, env: idle.id, kind: "warm", ms: HANDLER_MS });
        warm++;
      } else if (next.length < limit) {
        const id = next.length ? Math.max(...next.map((e) => e.id)) + 1 : 1;
        next.push({ id, invocations: 1 });
        added.push({ n, env: id, kind: "cold", ms: INIT_MS + HANDLER_MS });
        cold++;
      } else {
        added.push({ n, env: null, kind: "throttled", ms: 0 });
        throttled++;
      }
    }
    setEnvs(next);
    setLog([...added.reverse(), ...log].slice(0, 12));
    setNote(
      `${count} concurrent request${count > 1 ? "s" : ""}: ${warm} warm (reused an idle environment), ${cold} cold (download code + start runtime + run init code, ~${INIT_MS} ms)` +
        (throttled ? `, ${throttled} throttled with 429 because concurrency is capped at ${limit}.` : "."),
    );
  };
  const idle = () => {
    setEnvs([]);
    setNote("After minutes without traffic Lambda reclaims idle environments. The next request cold starts again (provisioned concurrency avoids this).");
  };

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <VizButton variant="primary" onClick={() => burst(1)}>Send 1 request</VizButton>
          <VizButton onClick={() => burst(5)}>Burst of 5</VizButton>
          <VizButton onClick={idle}>Wait 15 min idle</VizButton>
        </div>
        <label className="flex items-center gap-2 text-xs text-fg-2">
          Reserved concurrency
          <input type="range" min={1} max={5} value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="w-28 accent-accent" aria-label="Reserved concurrency" />
          <span className="font-mono">{limit}</span>
        </label>
        <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] text-fg-2">
          {["Client", "API Gateway", "Lambda", "DynamoDB"].map((s, i) => (
            <span key={s} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-muted">→</span>}
              <span className="whitespace-nowrap rounded border border-line bg-surface-2 px-2 py-1">{s}</span>
            </span>
          ))}
        </div>
        <Lane title="Execution environments" hint={`${envs.length}/${limit}`}>
          <div className="flex flex-wrap gap-2">
            <AnimatePresence initial={false}>
              {envs.map((e) => (
                <motion.div
                  key={e.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-md border border-teal/50 bg-teal-soft px-2 py-1 font-mono text-[11px] text-teal"
                >
                  env-{e.id} · {e.invocations} run{e.invocations > 1 ? "s" : ""}
                </motion.div>
              ))}
            </AnimatePresence>
            {envs.length === 0 && <span className="text-xs text-muted">None. Next request will cold start.</span>}
          </div>
        </Lane>
      </div>
      <Lane title="Invocations (newest first)">
        {log.length === 0 && <span className="text-xs text-muted">No requests yet.</span>}
        {log.map((r) => (
          <div key={r.n} className="flex items-center gap-2 text-[11px]">
            <span className="w-8 font-mono text-muted">#{r.n}</span>
            <Pill tone={r.kind === "cold" ? "warn" : r.kind === "warm" ? "ok" : "bad"}>{r.kind === "throttled" ? "429" : r.kind}</Pill>
            <div className="h-2 flex-1 rounded bg-surface-3">
              {r.kind !== "throttled" && (
                <div className="flex h-full overflow-hidden rounded" style={{ width: `${(r.ms / (INIT_MS + HANDLER_MS)) * 100}%` }}>
                  {r.kind === "cold" && <div className="h-full bg-warning/70" style={{ width: `${(INIT_MS / r.ms) * 100}%` }} />}
                  <div className="h-full flex-1 bg-success/70" />
                </div>
              )}
            </div>
            <span className="w-24 text-right font-mono text-muted">{r.env ? `env-${r.env} ${r.ms}ms` : "throttled"}</span>
          </div>
        ))}
      </Lane>
      <div className="md:col-span-2">
        <StepNote>{note}</StepNote>
      </div>
    </div>
  );
}

/* ---------- Event-driven flows: S3 → Lambda and SQS → Lambda + DLQ ---------- */

interface FlowStep {
  actor: string;
  text: string;
  tone?: Tone;
  queue?: { main: string[]; inflight: string[]; dlq: string[]; receives: number };
}

function s3Steps(fail: boolean): FlowStep[] {
  const base: FlowStep[] = [
    { actor: "Client", text: "A client uploads photo.jpg to the uploads bucket with PutObject." },
    { actor: "S3", text: "S3 emits an s3:ObjectCreated:Put event matching the bucket's notification config (prefix uploads/, suffix .jpg)." },
    { actor: "Lambda", text: "S3 invokes Lambda asynchronously: the event lands in Lambda's internal queue and S3 gets an immediate 202. Nobody waits for the result." },
  ];
  if (!fail)
    return [
      ...base,
      { actor: "Lambda", text: "The function reads the object, resizes it, and writes thumb.jpg.", tone: "ok" },
      { actor: "S3 (thumbs)", text: "Output goes to a different bucket. Writing back into the source bucket would trigger the function again: an infinite loop.", tone: "ok" },
    ];
  return [
    ...base,
    { actor: "Lambda", text: "Attempt 1 throws (corrupt image).", tone: "bad" },
    { actor: "Lambda", text: "Async invocations retry automatically: attempt 2 after ~1 minute fails too.", tone: "bad" },
    { actor: "Lambda", text: "Attempt 3 after ~2 more minutes fails. Retries (default 2) are exhausted.", tone: "bad" },
    { actor: "On-failure dest", text: "The event and error go to the on-failure destination (SQS/SNS/EventBridge) so it is not silently lost. Handlers must be idempotent because retries repeat work.", tone: "warn" },
  ];
}

function sqsSteps(poison: boolean): FlowStep[] {
  const q = (main: string[], inflight: string[], dlq: string[], receives: number) => ({ main, inflight, dlq, receives });
  const start: FlowStep[] = [
    { actor: "Producer", text: "Producers send order messages m1, m2, m3 to the orders queue.", queue: q(["m1", "m2", "m3"], [], [], 0) },
    { actor: "Lambda poller", text: "The event source mapping long-polls SQS and receives a batch. Messages become invisible for the visibility timeout, not deleted.", queue: q([], ["m1", "m2", "m3"], [], 1) },
  ];
  if (!poison)
    return [
      ...start,
      { actor: "Lambda", text: "The handler processes the batch successfully.", tone: "ok", queue: q([], ["m1", "m2", "m3"], [], 1) },
      { actor: "SQS", text: "On success the poller deletes the messages. Without a delete they would reappear after the visibility timeout.", tone: "ok", queue: q([], [], [], 1) },
    ];
  return [
    ...start,
    { actor: "Lambda", text: "m2 is malformed and the handler throws. With ReportBatchItemFailures only m2 is reported; m1 and m3 are deleted.", tone: "bad", queue: q([], ["m2"], [], 1) },
    { actor: "SQS", text: "The visibility timeout expires and m2 becomes visible again (receive count 1).", tone: "warn", queue: q(["m2"], [], [], 1) },
    { actor: "Lambda", text: "Received again (count 2), fails again.", tone: "bad", queue: q([], ["m2"], [], 2) },
    { actor: "Lambda", text: "Received a third time (count 3 = maxReceiveCount), fails again.", tone: "bad", queue: q([], ["m2"], [], 3) },
    { actor: "DLQ", text: "SQS's redrive policy moves m2 to the dead-letter queue. The poison message stops blocking the queue and can be inspected and redriven later.", tone: "warn", queue: q([], [], ["m2"], 3) },
  ];
}

function EventFlow({ flow }: { flow: "s3" | "sqs" }) {
  const [fail, setFail] = useState(false);
  const steps = flow === "s3" ? s3Steps(fail) : sqsSteps(fail);
  const stepper = useStepper(steps.length, 1500);
  const i = Math.min(stepper.step, steps.length - 1);
  const cur = steps[i];
  const actors = Array.from(new Set(steps.map((s) => s.actor)));
  const queue = [...steps.slice(0, i + 1)].reverse().find((s) => s.queue)?.queue;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <StepControls stepper={stepper} label={flow === "s3" ? "S3 event steps" : "SQS steps"} />
        <Toggle checked={fail} onChange={(v) => { setFail(v); stepper.reset(); }} label={flow === "s3" ? "Handler throws" : "Poison message m2"} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {actors.map((a) => (
          <span key={a} className={cn("rounded border px-2 py-1 text-[11px] transition-colors", a === cur.actor ? (cur.tone === "bad" ? "border-danger bg-danger-soft text-danger" : cur.tone === "warn" ? "border-warning bg-warning-soft text-warning" : "border-accent bg-accent-soft text-accent") : "border-line bg-surface-2 text-fg-2")}>
            {a}
          </span>
        ))}
      </div>
      {flow === "sqs" && queue && (
        <div className="grid gap-2 sm:grid-cols-3">
          {([["Visible", queue.main], ["In flight (invisible)", queue.inflight], ["DLQ", queue.dlq]] as const).map(([t, items]) => (
            <Lane key={t} title={t} className="min-h-20">
              <div className="flex flex-wrap gap-1.5">
                {items.map((m) => (
                  <motion.span key={m} layoutId={`msg-${m}`} transition={{ duration: 0.25 }} className={cn("rounded px-2 py-0.5 font-mono text-[11px]", t === "DLQ" ? "bg-danger-soft text-danger" : "bg-surface-3 text-fg")}>
                    {m}
                    {m === "m2" && queue.receives > 0 && fail ? ` ·rc${queue.receives}` : ""}
                  </motion.span>
                ))}
              </div>
            </Lane>
          ))}
        </div>
      )}
      <StepNote>
        <span className="font-semibold text-fg">{cur.actor}: </span>
        {cur.text}
      </StepNote>
    </div>
  );
}

export default function AwsServerless() {
  const [flow, setFlow] = useState<Flow>("api");
  return (
    <VizFrame
      title="Serverless on AWS"
      description="Synchronous API calls, async S3 events, and SQS polling each invoke Lambda differently."
      controls={
        <Segmented
          label="Invocation model"
          value={flow}
          onChange={setFlow}
          options={[
            { value: "api", label: "API → Lambda" },
            { value: "s3", label: "S3 event" },
            { value: "sqs", label: "SQS + DLQ" },
          ]}
        />
      }
      footer={
        flow === "api"
          ? "Synchronous: the caller waits, errors return to the caller, no automatic retries."
          : flow === "s3"
            ? "Asynchronous: Lambda queues the event and retries twice on failure."
            : "Poll-based: Lambda reads batches; failures return to the queue until maxReceiveCount, then the DLQ."
      }
    >
      {flow === "api" ? <ApiFlow /> : <EventFlow key={flow} flow={flow} />}
    </VizFrame>
  );
}
