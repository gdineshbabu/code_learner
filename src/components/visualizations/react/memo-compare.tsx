"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CodeTrace, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { Pill } from "./_shared";

type Mode = "neither" | "useMemo" | "useCallback" | "both";
type Cause = "mount" | "count" | "items";

interface RenderRec {
  n: number;
  cause: Cause;
  dataRef: string;
  fnRef: string;
  dataSame: boolean | null;
  fnSame: boolean | null;
  computed: boolean;
  child: boolean;
}

const hasMemo = (m: Mode) => m === "useMemo" || m === "both";
const hasCb = (m: Mode) => m === "useCallback" || m === "both";

function codeFor(m: Mode) {
  const data = hasMemo(m)
    ? "  const data = useMemo(() => expensiveSort(items), [items]);"
    : "  const data = expensiveSort(items);";
  const fn = hasCb(m) ? "  const onPick = useCallback((id) => setPicked(id), []);" : "  const onPick = (id) => setPicked(id);";
  return `function Dashboard({ items }) {
  const [count, setCount] = useState(0);
${data}
${fn}
  return <Chart data={data} onPick={onPick} />;
}
const Chart = memo(function Chart(props) { … });`;
}

const INITIAL: RenderRec = { n: 1, cause: "mount", dataRef: "Array#1", fnRef: "fn#1", dataSame: null, fnSame: null, computed: true, child: true };

export default function MemoCompareViz() {
  const [mode, setMode] = useState<Mode>("neither");
  const [renders, setRenders] = useState<RenderRec[]>([INITIAL]);
  const [alloc, setAlloc] = useState({ arr: 1, fn: 1 });

  const rerender = (cause: Exclude<Cause, "mount">) => {
    const prev = renders[renders.length - 1];
    const keepData = hasMemo(mode) && cause !== "items";
    const keepFn = hasCb(mode);
    const arr = keepData ? alloc.arr : alloc.arr + 1;
    const fn = keepFn ? alloc.fn : alloc.fn + 1;
    const rec: RenderRec = {
      n: prev.n + 1,
      cause,
      dataRef: `Array#${arr}`,
      fnRef: `fn#${fn}`,
      dataSame: keepData,
      fnSame: keepFn,
      computed: !keepData,
      child: !(keepData && keepFn),
    };
    setAlloc({ arr, fn });
    setRenders([...renders, rec].slice(-4));
  };

  const last = renders[renders.length - 1];
  let note = "First render: data and onPick are created and Chart mounts. Now re-render the parent.";
  if (last.cause !== "mount") {
    const parts: string[] = [];
    parts.push(
      last.dataSame
        ? "useMemo returned the cached array (deps unchanged) — expensiveSort was skipped"
        : last.cause === "items" && hasMemo(mode)
          ? "items changed, so useMemo recomputed a new array — that's correct"
          : "expensiveSort ran again and produced a new array",
    );
    parts.push(last.fnSame ? "useCallback returned the same function" : "a new onPick function was created");
    note = `${parts.join("; ")}. memo(Chart) compares each prop with Object.is: ${
      last.child ? "at least one prop changed, so Chart re-rendered" : "all props identical, so Chart skipped rendering"
    }.${mode === "useMemo" || mode === "useCallback" ? " Memoising only one prop is not enough — memo needs every prop to be stable." : ""}`;
  }

  return (
    <VizFrame
      title="useMemo vs useCallback"
      description="Both cache a value between renders: useMemo caches a computed result, useCallback caches the function itself."
      controls={
        <Segmented
          label="Hooks used"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setRenders([INITIAL]);
            setAlloc({ arr: 1, fn: 1 });
          }}
          options={[
            { value: "neither", label: "Neither" },
            { value: "useMemo", label: "useMemo" },
            { value: "useCallback", label: "useCallback" },
            { value: "both", label: "Both" },
          ]}
        />
      }
      footer={
        <div className="flex flex-wrap gap-2">
          <VizButton variant="primary" onClick={() => rerender("count")}>setCount (unrelated)</VizButton>
          <VizButton onClick={() => rerender("items")}>New items prop</VizButton>
        </div>
      }
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CodeTrace code={codeFor(mode)} className="text-[11.5px]" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[300px] text-left text-xs">
            <caption className="sr-only">Last renders of Dashboard</caption>
            <thead className="text-[11px] uppercase tracking-wide text-muted">
              <tr className="border-b border-line">
                <th className="py-1.5 pr-2 font-medium">Render</th>
                <th className="py-1.5 pr-2 font-medium">data</th>
                <th className="py-1.5 pr-2 font-medium">onPick</th>
                <th className="py-1.5 font-medium">Chart</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {renders.map((r) => (
                  <motion.tr
                    key={r.n}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="border-b border-line align-top last:border-0"
                  >
                    <td className="py-1.5 pr-2">
                      <div className="font-mono text-fg">#{r.n}</div>
                      <div className="text-[10px] text-muted">{r.cause}</div>
                    </td>
                    <td className="py-1.5 pr-2">
                      <div className="font-mono text-fg-2">{r.dataRef}</div>
                      {r.dataSame !== null && <Pill tone={r.dataSame ? "success" : "danger"}>{r.dataSame ? "same ref" : "new ref"}</Pill>}
                      {r.computed && <div className="text-[10px] text-warning">sort ran</div>}
                    </td>
                    <td className="py-1.5 pr-2">
                      <div className="font-mono text-fg-2">{r.fnRef}</div>
                      {r.fnSame !== null && <Pill tone={r.fnSame ? "success" : "danger"}>{r.fnSame ? "same ref" : "new ref"}</Pill>}
                    </td>
                    <td className="py-1.5">
                      <Pill tone={r.child ? "warning" : "success"}>{r.cause === "mount" ? "mounted" : r.child ? "re-rendered" : "skipped"}</Pill>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
