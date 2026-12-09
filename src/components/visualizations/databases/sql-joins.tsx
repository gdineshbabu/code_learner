"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CodeTrace, Segmented, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";

type User = { id: number; name: string };
type Order = { id: number; user_id: number; item: string };
type Join = "inner" | "left" | "right" | "full" | "cross";
type ResultRow = { u: User | null; o: Order | null; why: string };

const USERS: User[] = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Linus" },
  { id: 3, name: "Grace" },
];
const ORDERS: Order[] = [
  { id: 101, user_id: 1, item: "Book" },
  { id: 102, user_id: 1, item: "Pen" },
  { id: 103, user_id: 2, item: "Lamp" },
  { id: 104, user_id: 9, item: "Mug" },
];

const JOINS: { value: Join; label: string }[] = [
  { value: "inner", label: "INNER" },
  { value: "left", label: "LEFT" },
  { value: "right", label: "RIGHT" },
  { value: "full", label: "FULL" },
  { value: "cross", label: "CROSS" },
];

const SUMMARY: Record<Join, string> = {
  inner: "INNER JOIN keeps only pairs where the ON condition is true. Grace (no orders) and order 104 (user 9 does not exist) disappear.",
  left: "LEFT JOIN keeps every row of the left table (users). Users without a match get NULLs for the order columns.",
  right: "RIGHT JOIN keeps every row of the right table (orders). Order 104 has no matching user, so the user columns are NULL.",
  full: "FULL OUTER JOIN = matches + unmatched left rows + unmatched right rows, NULL-padded on the missing side.",
  cross: "CROSS JOIN has no condition: every user is paired with every order (3 × 4 = 12 rows, a Cartesian product).",
};

function sqlFor(join: Join): string {
  const kw = { inner: "INNER JOIN", left: "LEFT JOIN", right: "RIGHT JOIN", full: "FULL OUTER JOIN", cross: "CROSS JOIN" }[join];
  return `SELECT u.id, u.name, o.id, o.item\nFROM users u\n${kw} orders o${join === "cross" ? ";" : "\n  ON o.user_id = u.id;"}`;
}

function compute(join: Join): ResultRow[] {
  const rows: ResultRow[] = [];
  if (join === "cross") {
    for (const u of USERS) for (const o of ORDERS) rows.push({ u, o, why: `Pair ${u.name} with order ${o.id}: no condition is checked.` });
    return rows;
  }
  if (join === "right") {
    for (const o of ORDERS) {
      const u = USERS.find((x) => x.id === o.user_id) ?? null;
      rows.push({
        u,
        o,
        why: u
          ? `Order ${o.id}: user_id ${o.user_id} = users.id ${u.id} → matched with ${u.name}.`
          : `Order ${o.id}: no user with id ${o.user_id}. Kept anyway (right side is preserved), user columns are NULL.`,
      });
    }
    return rows;
  }
  const matched = new Set<number>();
  for (const u of USERS) {
    const ms = ORDERS.filter((o) => o.user_id === u.id);
    for (const o of ms) {
      matched.add(o.id);
      rows.push({ u, o, why: `${u.name}: users.id ${u.id} = orders.user_id ${o.user_id} for order ${o.id} → matched row.` });
    }
    if (ms.length === 0 && join !== "inner")
      rows.push({ u, o: null, why: `${u.name} has no orders. Kept because the left side is preserved; order columns are NULL.` });
  }
  if (join === "full") {
    for (const o of ORDERS)
      if (!matched.has(o.id))
        rows.push({ u: null, o, why: `Order ${o.id} never matched any user. FULL JOIN adds it with NULL user columns.` });
  }
  return rows;
}

function Null() {
  return <span className="font-mono text-[11px] italic text-warning">NULL</span>;
}

export default function SqlJoins() {
  const [join, setJoin] = useState<Join>("inner");
  const rows = compute(join);
  const stepper = useStepper(rows.length + 1, 900);
  const reduce = useReducedMotion();
  const shown = rows.slice(0, stepper.step);
  const cur = stepper.step > 0 ? rows[stepper.step - 1] : null;

  const pick = (j: Join) => {
    setJoin(j);
    stepper.reset();
  };

  const note = cur ? cur.why : `${SUMMARY[join]} Press Next to build the result one row at a time.`;

  return (
    <VizFrame
      title="SQL joins"
      description="Pick a join type and build the result row by row."
      controls={
        <>
          <Segmented label="Join type" value={join} onChange={pick} options={JOINS} />
          <StepControls stepper={stepper} label="Build result" />
          <VizButton onClick={() => stepper.goTo(rows.length)} disabled={stepper.atEnd}>
            All rows
          </VizButton>
        </>
      }
      footer={
        <span>
          Result: <span className="font-mono tabular-nums text-fg">{shown.length}</span> / {rows.length} rows.{" "}
          <span className="text-muted">{SUMMARY[join].split(".")[0]}.</span>
        </span>
      }
    >
      <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
        <div className="grid gap-3 sm:grid-cols-2 md:col-span-2 lg:col-span-1 lg:grid-cols-2">
          <SourceTable
            name="users u"
            head={["id", "name"]}
            rows={USERS.map((u) => ({ key: u.id, cells: [u.id, u.name], active: cur?.u?.id === u.id }))}
          />
          <SourceTable
            name="orders o"
            head={["id", "user_id", "item"]}
            rows={ORDERS.map((o) => ({ key: o.id, cells: [o.id, o.user_id, o.item], active: cur?.o?.id === o.id }))}
          />
        </div>
        <CodeTrace code={sqlFor(join)} className="md:col-span-2 lg:col-span-1" />
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-72 text-left text-xs">
          <caption className="sr-only">Join result</caption>
          <thead className="bg-surface-2 text-muted">
            <tr>
              {["u.id", "u.name", "o.id", "o.item"].map((h) => (
                <th key={h} scope="col" className="px-3 py-1.5 font-mono font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {shown.map((r, i) => (
                <motion.tr
                  key={`${join}-${i}`}
                  initial={reduce ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.2 }}
                  className={cn("border-t border-line", i === stepper.step - 1 ? "bg-accent-soft" : "bg-surface")}
                >
                  <td className="px-3 py-1.5 font-mono">{r.u ? r.u.id : <Null />}</td>
                  <td className="px-3 py-1.5">{r.u ? r.u.name : <Null />}</td>
                  <td className="px-3 py-1.5 font-mono">{r.o ? r.o.id : <Null />}</td>
                  <td className="px-3 py-1.5">{r.o ? r.o.item : <Null />}</td>
                </motion.tr>
              ))}
            </AnimatePresence>
            {shown.length === 0 && (
              <tr className="border-t border-line">
                <td colSpan={4} className="px-3 py-3 text-center text-muted">
                  Empty result so far
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}

function SourceTable({
  name,
  head,
  rows,
}: {
  name: string;
  head: string[];
  rows: { key: number; cells: (string | number)[]; active: boolean }[];
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div className="border-b border-line bg-surface-2 px-3 py-1 font-mono text-[11px] font-semibold text-muted">{name}</div>
      <table className="w-full text-left text-xs">
        <caption className="sr-only">{name}</caption>
        <thead className="text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-1 font-mono font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.key}
              className={cn("border-t border-line transition-colors", r.active ? "bg-teal-soft text-fg" : "text-fg-2")}
            >
              {r.cells.map((c, i) => (
                <td key={i} className={cn("px-3 py-1", typeof c === "number" && "font-mono tabular-nums")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
