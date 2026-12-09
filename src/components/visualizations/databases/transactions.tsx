"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";

type Level = "rc" | "rr" | "ser";
type Scenario = "dirty" | "nonrepeat" | "lost" | "skew";
type VState = "committed" | "in progress" | "aborted";
type Version = { row: string; value: string; xmin: number; xmax: number | null; xminState: VState; xmaxState?: VState };
type Kind = "ok" | "read" | "block" | "error" | "anomaly";
type Step = { tx: 1 | 2; sql: string; result?: string; kind: Kind; note: string; versions: Version[] };

const LEVEL_SQL: Record<Level, string> = { rc: "READ COMMITTED", rr: "REPEATABLE READ", ser: "SERIALIZABLE" };
const SCENARIOS: { value: Scenario; label: string }[] = [
  { value: "dirty", label: "Dirty read" },
  { value: "nonrepeat", label: "Non-repeatable read" },
  { value: "lost", label: "Lost update" },
  { value: "skew", label: "Write skew" },
];

const v = (row: string, value: string, xmin: number, xminState: VState, xmax: number | null = null, xmaxState?: VState): Version => ({
  row, value, xmin, xmax, xminState, xmaxState,
});
const SERIAL_ERR = "ERROR: could not serialize access due to concurrent update";

function build(s: Scenario, lvl: Level): { steps: Step[]; outcome: { kind: "anomaly" | "safe" | "error"; text: string } } {
  const begin = (tx: 1 | 2, versions: Version[]): Step => ({
    tx, sql: `BEGIN ISOLATION LEVEL ${LEVEL_SQL[lvl]};`, kind: "ok", versions,
    note: `T${tx} starts and gets transaction id ${100 + tx}. ${lvl === "rc" ? "Read Committed takes a fresh snapshot for every statement." : "Its snapshot is taken at the first statement and kept until commit."}`,
  });
  const snapshotWord = lvl === "rc" ? "new statement snapshot" : "transaction snapshot";

  if (s === "dirty") {
    const v0 = [v("acct 1", "100", 100, "committed")];
    const v1 = [v("acct 1", "100", 100, "committed", 101, "in progress"), v("acct 1", "50", 101, "in progress")];
    const v2 = [v("acct 1", "100", 100, "committed", 101, "aborted"), v("acct 1", "50", 101, "aborted")];
    return {
      steps: [
        begin(1, v0),
        begin(2, v0),
        { tx: 1, sql: "UPDATE accounts SET balance = 50 WHERE id = 1;", kind: "ok", versions: v1, note: "MVCC never overwrites in place: the old version gets xmax = 101 and a new version (xmin = 101) is written. T1 has not committed." },
        { tx: 2, sql: "SELECT balance FROM accounts WHERE id = 1;", result: "100", kind: "read", versions: v1, note: "T2 ignores the new version because its xmin (101) is still in progress, and still sees the old one because the xmax (101) is not committed. No dirty read." },
        { tx: 1, sql: "ROLLBACK;", kind: "ok", versions: v2, note: "T1 aborts. Version 50 is dead and the old version's xmax is ignored, so 100 stays live. VACUUM will clean up later." },
        { tx: 2, sql: "SELECT balance FROM accounts WHERE id = 1;  COMMIT;", result: "100", kind: "read", versions: v2, note: "T2 never saw the value 50, which never existed from its point of view." },
      ],
      outcome: { kind: "safe", text: "No anomaly. PostgreSQL never allows dirty reads, even when you ask for READ UNCOMMITTED (it behaves as Read Committed)." },
    };
  }

  if (s === "nonrepeat") {
    const v0 = [v("acct 1", "100", 100, "committed")];
    const v1 = [v("acct 1", "100", 100, "committed", 102, "in progress"), v("acct 1", "200", 102, "in progress")];
    const v2 = [v("acct 1", "100", 100, "committed", 102, "committed"), v("acct 1", "200", 102, "committed")];
    const rc = lvl === "rc";
    return {
      steps: [
        begin(1, v0),
        begin(2, v0),
        { tx: 1, sql: "SELECT balance FROM accounts WHERE id = 1;", result: "100", kind: "read", versions: v0, note: `T1 reads 100.${rc ? "" : " Its snapshot is fixed now: transaction 102 is still in progress at this point."}` },
        { tx: 2, sql: "UPDATE accounts SET balance = 200 WHERE id = 1;", kind: "ok", versions: v1, note: "T2 writes a new version (xmin = 102) and sets xmax = 102 on the old one." },
        { tx: 2, sql: "COMMIT;", kind: "ok", versions: v2, note: "T2 commits. The 200 version is now committed." },
        {
          tx: 1, sql: "SELECT balance FROM accounts WHERE id = 1;", result: rc ? "200" : "100", kind: rc ? "anomaly" : "read", versions: v2,
          note: rc
            ? "The new statement snapshot sees 102 as committed, so T1 now reads 200. The same query returned a different value: a non-repeatable read."
            : `In T1's ${snapshotWord}, 102 was still in progress, so version 200 stays invisible and T1 reads 100 again.`,
        },
        { tx: 1, sql: "COMMIT;", kind: "ok", versions: v2, note: "T1 commits." },
      ],
      outcome: rc
        ? { kind: "anomaly", text: "Non-repeatable read: under Read Committed, each statement sees the latest committed data." }
        : { kind: "safe", text: "Repeatable reads: one snapshot for the whole transaction, so T1 sees the same value both times." },
    };
  }

  if (s === "lost") {
    const v0 = [v("acct 1", "100", 100, "committed")];
    const v1 = [v("acct 1", "100", 100, "committed", 101, "in progress"), v("acct 1", "110", 101, "in progress")];
    const v2 = [v("acct 1", "100", 100, "committed", 101, "committed"), v("acct 1", "110", 101, "committed")];
    const rc = lvl === "rc";
    const v3 = rc ? [...v2.slice(0, 1), v("acct 1", "110", 101, "committed", 102, "in progress"), v("acct 1", "120", 102, "in progress")] : v2;
    const v4 = rc ? [...v2.slice(0, 1), v("acct 1", "110", 101, "committed", 102, "committed"), v("acct 1", "120", 102, "committed")] : v2;
    return {
      steps: [
        begin(1, v0),
        begin(2, v0),
        { tx: 1, sql: "SELECT balance FROM accounts WHERE id = 1;", result: "100", kind: "read", versions: v0, note: "T1 reads 100 and plans to deposit 10." },
        { tx: 2, sql: "SELECT balance FROM accounts WHERE id = 1;", result: "100", kind: "read", versions: v0, note: "T2 also reads 100 and plans to deposit 20." },
        { tx: 1, sql: "UPDATE accounts SET balance = 110 WHERE id = 1;", kind: "ok", versions: v1, note: "T1 writes 110 (100 + 10, computed in the app) and holds the row lock." },
        { tx: 2, sql: "UPDATE accounts SET balance = 120 WHERE id = 1;", result: "waiting…", kind: "block", versions: v1, note: "T2 tries to update the same row. The row's xmax (101) is still in progress, so T2 blocks on the row lock." },
        { tx: 1, sql: "COMMIT;", kind: "ok", versions: v2, note: "T1 commits and releases the lock. T2 wakes up." },
        rc
          ? { tx: 2, sql: "-- UPDATE resumes", result: "UPDATE 1", kind: "anomaly", versions: v3, note: "Read Committed re-checks the WHERE clause against the newest version (110) and applies T2's write: 120. T1's +10 is overwritten." }
          : { tx: 2, sql: "-- UPDATE resumes", result: SERIAL_ERR, kind: "error", versions: v2, note: `The row changed after T2's snapshot was taken. ${lvl === "rr" ? "Repeatable Read" : "Serializable"} refuses to update it and raises a serialization failure (SQLSTATE 40001).` },
        rc
          ? { tx: 2, sql: "COMMIT;", kind: "ok", versions: v4, note: "Final balance is 120, but 130 was expected." }
          : { tx: 2, sql: "ROLLBACK;  -- then retry", kind: "ok", versions: v2, note: "T2 must roll back and retry. The retry reads 110 and writes 130." },
      ],
      outcome: rc
        ? { kind: "anomaly", text: "Lost update: final balance 120 instead of 130. Fix: SELECT … FOR UPDATE, or an atomic SET balance = balance + 20." }
        : { kind: "error", text: `Postgres raised “${SERIAL_ERR}”. No update is lost, but the app must retry the transaction.` },
    };
  }

  // write skew: at least one doctor must stay on call
  const v0 = [v("alice", "on_call", 100, "committed"), v("bob", "on_call", 100, "committed")];
  const v1 = [v("alice", "on_call", 100, "committed", 101, "in progress"), v("alice", "off", 101, "in progress"), v0[1]];
  const v2 = [...v1.slice(0, 2), v("bob", "on_call", 100, "committed", 102, "in progress"), v("bob", "off", 102, "in progress")];
  const v3 = [v("alice", "on_call", 100, "committed", 101, "committed"), v("alice", "off", 101, "committed"), ...v2.slice(2)];
  const ser = lvl === "ser";
  const v4 = ser
    ? [...v3.slice(0, 2), v("bob", "on_call", 100, "committed", 102, "aborted"), v("bob", "off", 102, "aborted")]
    : [...v3.slice(0, 2), v("bob", "on_call", 100, "committed", 102, "committed"), v("bob", "off", 102, "committed")];
  return {
    steps: [
      begin(1, v0),
      begin(2, v0),
      { tx: 1, sql: "SELECT count(*) FROM doctors WHERE on_call;", result: "2", kind: "read", versions: v0, note: "Alice (T1) checks the rule: 2 on call, so she can go off call." },
      { tx: 2, sql: "SELECT count(*) FROM doctors WHERE on_call;", result: "2", kind: "read", versions: v0, note: "Bob (T2) checks too and also sees 2." },
      { tx: 1, sql: "UPDATE doctors SET on_call = false WHERE name = 'alice';", kind: "ok", versions: v1, note: "T1 updates Alice's row only." },
      { tx: 2, sql: "UPDATE doctors SET on_call = false WHERE name = 'bob';", kind: "ok", versions: v2, note: `T2 updates Bob's row. The rows differ, so there is no lock conflict.${ser ? " SSI does record that each transaction read data the other one wrote (rw-dependencies)." : ""}` },
      { tx: 1, sql: "COMMIT;", kind: "ok", versions: v3, note: "T1 commits first." },
      ser
        ? { tx: 2, sql: "COMMIT;", result: "ERROR: could not serialize access due to read/write dependencies among transactions", kind: "error", versions: v4, note: "Serializable (SSI) finds a dangerous cycle (T1 → T2 → T1) and aborts T2. A retry would see count = 1 and refuse." }
        : { tx: 2, sql: "COMMIT;", kind: "anomaly", versions: v4, note: `T2 commits too. Each read was valid in its own ${snapshotWord}, but together they break the rule: nobody is on call.` },
    ],
    outcome: ser
      ? { kind: "error", text: "Serializable raised a serialization failure. The invariant holds; retry the aborted transaction." }
      : { kind: "anomaly", text: `Write skew: 0 doctors on call. ${lvl === "rr" ? "Repeatable Read (snapshot isolation) does not prevent it." : "Read Committed does not prevent it."} Use SERIALIZABLE or lock the rows you read (FOR UPDATE).` },
  };
}

const KIND_CLS: Record<Kind, string> = {
  ok: "text-fg-2",
  read: "text-teal",
  block: "text-warning",
  error: "text-danger",
  anomaly: "text-danger",
};
const STATE_CLS: Record<VState, string> = { committed: "text-success", "in progress": "text-warning", aborted: "text-danger" };

export default function Transactions() {
  const [level, setLevel] = useState<Level>("rc");
  const [scenario, setScenario] = useState<Scenario>("nonrepeat");
  const { steps, outcome } = build(scenario, level);
  const stepper = useStepper(steps.length, 1400);
  const reduce = useReducedMotion();
  const cur = steps[stepper.step];

  return (
    <VizFrame
      title="Transactions & isolation (PostgreSQL MVCC)"
      description="Two concurrent transactions on shared rows. Pick a scenario and an isolation level, then step through."
      controls={
        <>
          <label className="flex items-center gap-1.5 text-xs text-muted">
            Scenario
            <select
              value={scenario}
              onChange={(e) => {
                setScenario(e.target.value as Scenario);
                stepper.reset();
              }}
              className="h-7 rounded-md border border-line bg-surface px-2 text-xs text-fg focus:border-accent focus:outline-none"
            >
              {SCENARIOS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <Segmented
            label="Isolation level"
            value={level}
            onChange={(l) => {
              setLevel(l);
              stepper.reset();
            }}
            options={[
              { value: "rc", label: "Read Committed" },
              { value: "rr", label: "Repeatable Read" },
              { value: "ser", label: "Serializable" },
            ]}
          />
          <StepControls stepper={stepper} />
        </>
      }
      footer={
        stepper.atEnd ? (
          <span className={cn("font-medium", outcome.kind === "anomaly" ? "text-danger" : outcome.kind === "error" ? "text-warning" : "text-success")}>
            {outcome.kind === "anomaly" ? "Anomaly. " : outcome.kind === "error" ? "Error raised. " : "Safe. "}
            <span className="font-normal text-fg-2">{outcome.text}</span>
          </span>
        ) : (
          <span className="text-muted">Step to the end to see the outcome.</span>
        )
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="overflow-x-auto">
          <div className="grid min-w-72 grid-cols-2 gap-x-2 text-xs">
            {[1, 2].map((tx) => (
              <div key={tx} className="border-b border-line pb-1 font-semibold text-muted">
                T{tx} <span className="font-mono font-normal">(xid {100 + tx})</span>
              </div>
            ))}
            {steps.map((s, i) => {
              const done = i <= stepper.step;
              const cell = (
                <motion.div
                  initial={false}
                  animate={{ opacity: done ? 1 : 0.3 }}
                  transition={{ duration: reduce ? 0 : 0.2 }}
                  className={cn("rounded-md border px-2 py-1", i === stepper.step ? "border-accent bg-accent-soft" : "border-transparent")}
                >
                  <code className="block break-words font-mono text-[11px] text-fg">{s.sql}</code>
                  {s.result && done && <span className={cn("mt-0.5 block font-mono text-[11px]", KIND_CLS[s.kind])}>→ {s.result}</span>}
                </motion.div>
              );
              return (
                <div key={i} className="contents">
                  <div className="py-0.5">{s.tx === 1 ? cell : null}</div>
                  <div className="py-0.5">{s.tx === 2 ? cell : null}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-64 text-left text-[11px]">
            <caption className="border-b border-line bg-surface-2 px-3 py-1 text-left text-[11px] font-semibold uppercase tracking-wide text-muted">
              Row versions (heap tuples)
            </caption>
            <thead className="text-muted">
              <tr>
                {["row", "value", "xmin", "xmax"].map((h) => (
                  <th key={h} scope="col" className="px-2 py-1 font-mono font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {cur.versions.map((ver) => (
                  <motion.tr
                    key={`${ver.row}-${ver.xmin}`}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: ver.xminState === "aborted" ? 0.5 : 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduce ? 0 : 0.22 }}
                    className="border-t border-line"
                  >
                    <td className="px-2 py-1 text-fg-2">{ver.row}</td>
                    <td className={cn("px-2 py-1 font-mono text-fg", ver.xminState === "aborted" && "line-through")}>{ver.value}</td>
                    <td className="px-2 py-1 font-mono">
                      {ver.xmin} <span className={STATE_CLS[ver.xminState]}>{ver.xminState}</span>
                    </td>
                    <td className="px-2 py-1 font-mono">
                      {ver.xmax ?? <span className="text-muted">—</span>}{" "}
                      {ver.xmaxState && <span className={STATE_CLS[ver.xmaxState]}>{ver.xmaxState}</span>}
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
          <p className="border-t border-line px-3 py-1.5 text-[11px] text-muted">
            A version is visible if its xmin committed before your snapshot and its xmax did not.
          </p>
        </div>
      </div>

      <StepNote>
        <span className="font-semibold text-fg">T{cur.tx}: </span>
        {cur.note}
      </StepNote>
    </VizFrame>
  );
}
