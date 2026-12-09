"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CodeTrace, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";

type PState = "pending" | "fulfilled" | "rejected";
interface Link {
  label: string;
  result: PState;
  value: string;
  ran: boolean;
  note: string;
  log?: string;
}
interface Scenario {
  label: string;
  code: string;
  links: Link[];
}

const SCENARIOS = {
  happy: {
    label: "Happy path",
    code: `fetchUser()
  .then(user => user.id)
  .then(id => id * 10)
  .finally(() => log("done"))
  .then(v => log(v));`,
    links: [
      { label: "fetchUser()", result: "fulfilled", value: "{ id: 4 }", ran: true, note: "The first promise settles: fetchUser resolves with a user object. This queues the next .then handler." },
      { label: ".then(user => user.id)", result: "fulfilled", value: "4", ran: true, note: "The handler returns 4, so the promise returned by .then fulfils with 4. Each .then returns a NEW promise." },
      { label: ".then(id => id * 10)", result: "fulfilled", value: "40", ran: true, note: "Return values flow down the chain: 4 × 10 = 40." },
      { label: ".finally(() => log(\"done\"))", result: "fulfilled", value: "40", ran: true, log: "done", note: "finally runs for either outcome, gets no argument, and passes the original value (40) through unchanged." },
      { label: ".then(v => log(v))", result: "fulfilled", value: "undefined", ran: true, log: "40", note: "Logs 40. The handler returns nothing, so the last promise fulfils with undefined." },
    ],
  },
  reject: {
    label: "Rejection",
    code: `fetchUser()          // rejects: 404
  .then(user => user.id)
  .then(id => id * 10)
  .catch(err => "guest")
  .then(v => log(v));`,
    links: [
      { label: "fetchUser()", result: "rejected", value: "Error: 404", ran: true, note: "The request fails, so the first promise is rejected with an Error." },
      { label: ".then(user => user.id)", result: "rejected", value: "Error: 404", ran: false, note: ".then has no rejection handler here, so its callback is skipped and the rejection passes to the next promise." },
      { label: ".then(id => id * 10)", result: "rejected", value: "Error: 404", ran: false, note: "Skipped again. A rejection travels down the chain like an exception until something handles it." },
      { label: ".catch(err => \"guest\")", result: "fulfilled", value: "\"guest\"", ran: true, note: ".catch handles the error. Returning a value recovers: the promise from .catch is FULFILLED with \"guest\"." },
      { label: ".then(v => log(v))", result: "fulfilled", value: "undefined", ran: true, log: "guest", note: "The chain is healthy again, so this .then runs and logs \"guest\"." },
    ],
  },
  throws: {
    label: "Throw",
    code: `Promise.resolve(2)
  .then(n => { throw new Error("bad " + n); })
  .then(() => log("never"))
  .catch(e => e.message)
  .finally(() => log("cleanup"));`,
    links: [
      { label: "Promise.resolve(2)", result: "fulfilled", value: "2", ran: true, note: "An already-fulfilled promise. Its .then handler is queued as a microtask." },
      { label: ".then(n => { throw … })", result: "rejected", value: "Error: bad 2", ran: true, note: "Throwing inside a handler rejects the promise that .then returned. No try/catch needed." },
      { label: ".then(() => log(\"never\"))", result: "rejected", value: "Error: bad 2", ran: false, note: "Skipped: its input is rejected and it has no onRejected handler." },
      { label: ".catch(e => e.message)", result: "fulfilled", value: "\"bad 2\"", ran: true, note: "catch(fn) is just .then(undefined, fn). It returns the message, so the chain recovers." },
      { label: ".finally(() => log(\"cleanup\"))", result: "fulfilled", value: "\"bad 2\"", ran: true, log: "cleanup", note: "finally logs and passes \"bad 2\" through. Good place for cleanup such as hiding a spinner." },
    ],
  },
} satisfies Record<string, Scenario>;

type Key = keyof typeof SCENARIOS;
const OPTIONS = (Object.keys(SCENARIOS) as Key[]).map((k) => ({ value: k, label: SCENARIOS[k].label }));

const STATE_CLS: Record<PState, string> = {
  pending: "border-line bg-surface-2 text-muted",
  fulfilled: "border-success/40 bg-success-soft text-success",
  rejected: "border-danger/40 bg-danger-soft text-danger",
};

export default function PromiseViz() {
  const [key, setKey] = useState<Key>("happy");
  return <Inner key={key} scenario={key} onScenario={setKey} />;
}

function Inner({ scenario, onScenario }: { scenario: Key; onScenario: (k: Key) => void }) {
  const { code, links }: Scenario = SCENARIOS[scenario];
  const stepper = useStepper(links.length + 1, 1400);
  const settled = stepper.step; // number of links settled so far
  const reduce = useReducedMotion();
  const logs = links.slice(0, settled).flatMap((l) => (l.log ? [l.log] : []));
  const note =
    settled === 0
      ? "The whole chain is built synchronously: every .then/.catch/.finally immediately returns a new pending promise. Handlers run later, as microtasks, when the previous promise settles."
      : links[settled - 1].note;

  return (
    <VizFrame
      title="Promise chains"
      description="States, chaining, and how rejections propagate."
      controls={<Segmented label="Scenario" value={scenario} onChange={onScenario} options={OPTIONS} />}
      footer={<StepControls stepper={stepper} />}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <CodeTrace code={code} activeLine={settled === 0 ? undefined : settled} />
        <ol className="flex flex-col gap-1.5" aria-label="Promises in the chain">
          {links.map((l, i) => {
            const done = i < settled;
            const st: PState = done ? l.result : "pending";
            const current = i === settled - 1;
            return (
              <li key={l.label} className="flex flex-col">
                {i > 0 && <span aria-hidden className="ml-4 h-2 w-px bg-line-strong" />}
                <motion.div
                  animate={current && !reduce ? { scale: [1, 1.02, 1] } : { scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className={cn("rounded-md border px-2.5 py-1.5 text-xs", current ? "border-accent" : "border-line", "bg-surface")}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-fg">p{i + 1} = {l.label}</span>
                    <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors", STATE_CLS[st])}>{st}</span>
                  </div>
                  {done && (
                    <div className="mt-1 flex flex-wrap gap-x-3 font-mono text-[11px] text-fg-2">
                      <span>{l.result === "rejected" ? "reason" : "value"}: {l.value}</span>
                      {i > 0 && <span className={l.ran ? "text-teal" : "text-muted"}>{l.ran ? "handler ran" : "handler skipped"}</span>}
                    </div>
                  )}
                </motion.div>
              </li>
            );
          })}
          <li className="mt-2 rounded-md border border-code-line bg-code px-2.5 py-1.5 font-mono text-xs text-code-fg" aria-label="Console">
            console: {logs.length ? logs.join(", ") : "—"}
          </li>
        </ol>
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
