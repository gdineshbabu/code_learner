"use client";

import { useState, type ReactNode } from "react";
import { LayoutGroup, motion } from "motion/react";
import { Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { Pill, type PillTone } from "./_shared";
import { cn } from "@/lib/utils";

interface Item {
  id: string;
  text: string;
}
const BEFORE: Item[] = [
  { id: "a", text: "Apple" },
  { id: "b", text: "Banana" },
  { id: "c", text: "Cherry" },
];
const SCENARIOS = {
  prepend: { label: "Insert at start", after: [{ id: "k", text: "Kiwi" }, ...BEFORE] },
  reverse: { label: "Reverse", after: [...BEFORE].reverse() },
  remove: { label: "Remove middle", after: [BEFORE[0], BEFORE[2]] },
} as const;
type ScenarioKey = keyof typeof SCENARIOS;
type KeyMode = "index" | "id";

type Op = "kept" | "moved" | "patched" | "created" | "destroyed";
const OP_TONE: Record<Op, PillTone> = { kept: "success", moved: "teal", patched: "warning", created: "accent", destroyed: "danger" };

/** A real DOM <li> with its own uncontrolled state (the checkbox). */
interface DomNode {
  dom: string;
  text: string;
  checked: boolean;
  op?: Op;
}

const INITIAL_DOM: DomNode[] = BEFORE.map((it, i) => ({ dom: `li#${i + 1}`, text: it.text, checked: it.id === "a" }));

function diff(after: readonly Item[], mode: KeyMode) {
  const result: DomNode[] = [];
  const destroyed: DomNode[] = [];
  let fresh = INITIAL_DOM.length;
  if (mode === "id") {
    // React's placement rule: a reused node moves only if its old index is left of the last placed one.
    let lastPlaced = 0;
    after.forEach((it) => {
      const oldIdx = BEFORE.findIndex((b) => b.id === it.id);
      if (oldIdx === -1) result.push({ dom: `li#${++fresh}`, text: it.text, checked: false, op: "created" });
      else if (oldIdx < lastPlaced) result.push({ ...INITIAL_DOM[oldIdx], op: "moved" });
      else {
        lastPlaced = oldIdx;
        result.push({ ...INITIAL_DOM[oldIdx], op: "kept" });
      }
    });
    BEFORE.forEach((b, i) => {
      if (!after.some((a) => a.id === b.id)) destroyed.push({ ...INITIAL_DOM[i], op: "destroyed" });
    });
  } else {
    after.forEach((it, i) => {
      const old = INITIAL_DOM[i];
      if (!old) result.push({ dom: `li#${++fresh}`, text: it.text, checked: false, op: "created" });
      else result.push({ ...old, text: it.text, op: old.text === it.text ? "kept" : "patched" });
    });
    INITIAL_DOM.slice(after.length).forEach((d) => destroyed.push({ ...d, op: "destroyed" }));
  }
  return { result, destroyed };
}

function DomRow({ node, showOp, prevText }: { node: DomNode; showOp: boolean; prevText?: string }) {
  return (
    <motion.div
      layout
      layoutId={node.dom}
      transition={{ duration: 0.3 }}
      className={cn(
        "flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs",
        showOp && node.op === "destroyed" ? "border-danger/40 bg-danger-soft/60 opacity-70" : "border-line bg-surface",
      )}
    >
      <span className="font-mono text-[11px] text-muted">{node.dom}</span>
      <span aria-hidden className={cn("inline-flex size-3.5 items-center justify-center rounded-sm border text-[9px]", node.checked ? "border-accent bg-accent text-accent-fg" : "border-line-strong")}>
        {node.checked ? "✓" : ""}
      </span>
      <span className="sr-only">{node.checked ? "checked" : "unchecked"}</span>
      <span className="text-fg">
        {showOp && prevText && prevText !== node.text ? (
          <>
            <s className="text-muted">{prevText}</s> → {node.text}
          </>
        ) : (
          node.text
        )}
      </span>
      {showOp && node.op && <Pill tone={OP_TONE[node.op]} className="ml-auto">{node.op}</Pill>}
    </motion.div>
  );
}

function Inner({ scenario, mode, controls }: { scenario: ScenarioKey; mode: KeyMode; controls: ReactNode }) {
  const stepper = useStepper(3, 1600);
  const after = SCENARIOS[scenario].after;
  const { result, destroyed } = diff(after, mode);
  const s = stepper.step;
  const elements = s === 0 ? BEFORE : after;
  const counts = (op: Op) => [...result, ...destroyed].filter((n) => n.op === op).length;
  const bug = result.some((n, i) => n.checked && after[i].id !== "a");

  const notes = [
    `Previous render: three <li> DOM nodes. The learner ticked the checkbox inside "Apple" — that state lives in DOM node li#1.`,
    mode === "id"
      ? `Diffing by key: React matches elements with the same key across renders, so each item finds its own DOM node — ${counts("kept")} kept, ${counts("moved")} moved, ${counts("created")} created, ${counts("destroyed")} destroyed.`
      : `Diffing by index: React pairs position 0 with old position 0, and so on. Same type → reuse the node and patch its text — ${counts("patched")} patched, ${counts("created")} created, ${counts("destroyed")} destroyed.`,
    bug
      ? "Result: the tick stayed with DOM node li#1, which now shows a different item. Index keys tie state to position, not to the item."
      : mode === "id"
        ? "Result: DOM nodes moved with their items, so the tick is still on Apple. Stable keys = correct state and minimal DOM work."
        : "Result: this particular change happened to keep indexes aligned, so no state was mixed up — but the text of reused nodes may still have been patched.",
  ];

  return (
    <VizFrame
      title="Reconciliation and keys"
      description="React diffs the new element tree against the old one and decides which DOM nodes to keep, move, patch, create or remove."
      controls={
        <>
          {controls}
          <StepControls stepper={stepper} />
        </>
      }
      footer={<span className="font-mono text-xs">{`items.map((item, i) => <li key={${mode === "id" ? "item.id" : "i"}}><input type="checkbox" /> {item.text}</li>)`}</span>}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Lane title={s === 0 ? "Elements (previous render)" : "Elements (next render)"}>
          {elements.map((it, i) => (
            <div key={`${s === 0 ? "old" : "new"}-${it.id}`} className="flex items-center gap-2 rounded-md border border-line bg-surface-2 px-2 py-1.5 font-mono text-xs text-fg-2">
              <span className="text-accent">key={mode === "id" ? `"${it.id}"` : i}</span>
              <span>{it.text}</span>
            </div>
          ))}
        </Lane>
        <Lane title="Real DOM" hint={["before", "diff", "after commit"][s]}>
          <LayoutGroup id={`dom-${scenario}-${mode}`}>
            {s === 0 && INITIAL_DOM.map((n) => <DomRow key={n.dom} node={n} showOp={false} />)}
            {s === 1 && [...result, ...destroyed].map((n) => <DomRow key={n.dom} node={n} showOp prevText={INITIAL_DOM.find((d) => d.dom === n.dom)?.text} />)}
            {s === 2 && result.map((n) => <DomRow key={n.dom} node={n} showOp={false} />)}
          </LayoutGroup>
        </Lane>
      </div>
      <StepNote>{notes[s]}</StepNote>
    </VizFrame>
  );
}

export default function ReconciliationViz() {
  const [scenario, setScenario] = useState<ScenarioKey>("prepend");
  const [mode, setMode] = useState<KeyMode>("index");
  const controls = (
    <>
      <Segmented
        label="Change"
        value={scenario}
        onChange={setScenario}
        options={(Object.keys(SCENARIOS) as ScenarioKey[]).map((k) => ({ value: k, label: SCENARIOS[k].label }))}
      />
      <Segmented
        label="Key strategy"
        value={mode}
        onChange={setMode}
        options={[
          { value: "index", label: "key={index}" },
          { value: "id", label: "key={item.id}" },
        ]}
      />
    </>
  );
  return <Inner key={`${scenario}-${mode}`} scenario={scenario} mode={mode} controls={controls} />;
}
