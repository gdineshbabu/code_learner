"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CodeTrace, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";

interface Node {
  id: number;
  val: number;
}

interface RevStep {
  line: number;
  prev: number; // index or -1 (null)
  curr: number;
  next: number | null; // null = not yet assigned
  nextOf: number[]; // nextOf[i] = index the node points to, -1 = null
  note: string;
}

const REVERSE_CODE = `let prev = null, curr = head;
while (curr !== null) {
  const next = curr.next;
  curr.next = prev;
  prev = curr; curr = next;
}
head = prev;`;

function buildReverse(nodes: Node[]): RevStep[] {
  const n = nodes.length;
  const nextOf = nodes.map((_, i) => (i + 1 < n ? i + 1 : -1));
  const name = (i: number) => (i < 0 ? "null" : String(nodes[i].val));
  const steps: RevStep[] = [];
  let prev = -1;
  let curr = n > 0 ? 0 : -1;
  steps.push({ line: 1, prev, curr, next: null, nextOf: [...nextOf], note: `Start: prev = null, curr = head (${name(curr)}).` });
  while (curr !== -1) {
    const next = nextOf[curr];
    steps.push({ line: 3, prev, curr, next, nextOf: [...nextOf], note: `Save next = ${name(next)} before we overwrite curr.next, otherwise the rest of the list is lost.` });
    nextOf[curr] = prev;
    steps.push({ line: 4, prev, curr, next, nextOf: [...nextOf], note: `Flip the link: ${name(curr)}.next now points to ${name(prev)}.` });
    prev = curr;
    curr = next;
    steps.push({ line: 5, prev, curr, next, nextOf: [...nextOf], note: `Advance: prev = ${name(prev)}, curr = ${name(curr)}.` });
  }
  steps.push({ line: 7, prev, curr: -1, next: null, nextOf: [...nextOf], note: `curr is null, so the loop ends. head = prev (${name(prev)}). Reversed in O(n) time, O(1) extra space.` });
  return steps;
}

const INITIAL: Node[] = [
  { id: 1, val: 12 },
  { id: 2, val: 7 },
  { id: 3, val: 31 },
  { id: 4, val: 5 },
];

export default function LinkedListViz() {
  const reduce = useReducedMotion();
  const [nodes, setNodes] = useState<Node[]>(INITIAL);
  const [nextId, setNextId] = useState(5);
  const [value, setValue] = useState("20");
  const [index, setIndex] = useState("2");
  const [note, setNote] = useState("A singly linked list: each node stores a value and a pointer to the next node. Only the head is directly reachable.");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [revSteps, setRevSteps] = useState<RevStep[] | null>(null);
  const stepper = useStepper(revSteps ? revSteps.length : 1, 1100);

  const reversing = revSteps !== null;
  const rs = revSteps ? revSteps[Math.min(stepper.step, revSteps.length - 1)] : null;
  const val = Number.parseInt(value, 10);
  const valOk = Number.isFinite(val) && Math.abs(val) < 1000;
  const idx = Number.parseInt(index, 10);

  function insertAt(i: number, label: string, walked: number) {
    if (!valOk) return setNote("Enter a number between -999 and 999.");
    if (nodes.length >= 8) return setNote("This demo caps the list at 8 nodes. Delete one first.");
    const node = { id: nextId, val };
    setNextId(nextId + 1);
    setNodes([...nodes.slice(0, i), node, ...nodes.slice(i)]);
    setHighlight(node.id);
    setNote(`${label}: walked ${walked} node${walked === 1 ? "" : "s"}, then re-pointed ${i === 0 ? "head" : "one next pointer"} to the new node ${val}.`);
  }

  function deleteAt(i: number) {
    if (nodes.length === 0) return setNote("The list is empty: nothing to delete.");
    if (!Number.isInteger(i) || i < 0 || i >= nodes.length) return setNote(`Index must be between 0 and ${nodes.length - 1}.`);
    const removed = nodes[i];
    setNodes(nodes.filter((_, k) => k !== i));
    setHighlight(null);
    setNote(
      i === 0
        ? `Deleted head ${removed.val} in O(1): head = head.next.`
        : `Walked ${i} nodes to the predecessor, then set prev.next = ${removed.val}.next. The removed node is garbage-collected.`,
    );
  }

  function startReverse() {
    if (nodes.length < 2) return setNote("Add at least two nodes to see a reversal.");
    setRevSteps(buildReverse(nodes));
    setHighlight(null);
    stepper.reset();
  }

  function finishReverse() {
    if (stepper.atEnd) {
      setNodes([...nodes].reverse());
      setNote("Reversal applied. The old tail is now the head.");
    } else setNote("Reversal cancelled; the list is unchanged.");
    setRevSteps(null);
    stepper.reset();
  }

  const pointerTags = (i: number) => {
    if (!rs) return [];
    const tags: string[] = [];
    if (rs.prev === i) tags.push("prev");
    if (rs.curr === i) tags.push("curr");
    if (rs.next === i && rs.line !== 1) tags.push("next");
    return tags;
  };

  const headIdx = rs ? (rs.line === 7 ? rs.prev : 0) : 0;

  const controls = reversing ? (
    <>
      <StepControls stepper={stepper} label="Reversal steps" />
      <VizButton onClick={finishReverse} variant="primary">
        {stepper.atEnd ? "Apply" : "Cancel"}
      </VizButton>
    </>
  ) : (
    <VizButton onClick={startReverse}>Reverse step-by-step</VizButton>
  );

  return (
    <VizFrame
      title="Singly linked list"
      description="Insert and delete nodes, then reverse the list pointer by pointer."
      controls={controls}
      footer={
        <span className="font-mono text-xs">
          length = {nodes.length} · head insert O(1) · tail insert O(n) without a tail pointer · index access O(n)
        </span>
      }
    >
      {!reversing && (
        <div className="mb-4 flex flex-wrap items-end gap-2 text-xs">
          <label className="flex flex-col gap-1 text-muted">
            Value
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              inputMode="numeric"
              className="h-7 w-16 rounded-md border border-line bg-surface px-2 font-mono text-fg"
            />
          </label>
          <label className="flex flex-col gap-1 text-muted">
            Index
            <input
              value={index}
              onChange={(e) => setIndex(e.target.value)}
              inputMode="numeric"
              className="h-7 w-14 rounded-md border border-line bg-surface px-2 font-mono text-fg"
            />
          </label>
          <VizButton onClick={() => insertAt(0, "Insert at head", 0)}>Insert head</VizButton>
          <VizButton onClick={() => insertAt(nodes.length, "Insert at tail", nodes.length)}>Insert tail</VizButton>
          <VizButton
            onClick={() =>
              Number.isInteger(idx) && idx >= 0 && idx <= nodes.length
                ? insertAt(idx, `Insert at index ${idx}`, idx)
                : setNote(`Index must be between 0 and ${nodes.length}.`)
            }
          >
            Insert at index
          </VizButton>
          <VizButton onClick={() => deleteAt(idx)}>Delete at index</VizButton>
        </div>
      )}

      <div className={cn("grid gap-4", reversing && "lg:grid-cols-[1fr_auto]")}>
        <div className="overflow-x-auto pb-2">
          <ol className="flex min-h-24 items-start gap-0 pt-5" aria-label="List nodes">
            <li className="mr-2 flex flex-col items-center self-center font-mono text-[11px] text-accent">
              head
              <span aria-hidden>↓ {nodes.length ? "" : "null"}</span>
            </li>
            <AnimatePresence initial={false}>
              {nodes.map((n, i) => {
                const tags = pointerTags(i);
                const isHead = i === headIdx;
                const out = rs ? rs.nextOf[i] : i + 1 < nodes.length ? i + 1 : -1;
                const nextBack = rs && i + 1 < nodes.length && rs.nextOf[i + 1] === i;
                return (
                  <motion.li
                    key={n.id}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    transition={{ duration: 0.25 }}
                    className="flex items-start"
                  >
                    <div className="flex flex-col items-center">
                      <div
                        className={cn(
                          "flex h-10 overflow-hidden rounded-md border font-mono text-sm",
                          tags.includes("curr") ? "border-accent bg-accent-soft" : "border-line-strong bg-surface",
                          highlight === n.id && "border-success bg-success-soft",
                          isHead && rs && "ring-1 ring-accent",
                        )}
                      >
                        <span className="flex w-10 items-center justify-center text-fg">{n.val}</span>
                        <span className="flex w-5 items-center justify-center border-l border-line bg-surface-2 text-[10px] text-muted">
                          {out === -1 ? "∅" : "•"}
                        </span>
                      </div>
                      <div className="mt-1 flex min-h-4 flex-col items-center gap-0.5">
                        {tags.map((t) => (
                          <span
                            key={t}
                            className={cn(
                              "rounded px-1 font-mono text-[10px]",
                              t === "curr" && "bg-accent text-accent-fg",
                              t === "prev" && "bg-teal-soft text-teal",
                              t === "next" && "bg-warning-soft text-warning",
                            )}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    {i < nodes.length - 1 && (
                      <span className="flex h-10 w-8 items-center justify-center font-mono text-sm" aria-hidden>
                        {out === i + 1 ? (
                          <span className="text-fg-2">→</span>
                        ) : nextBack ? (
                          <span className="text-accent">←</span>
                        ) : (
                          <span className="text-muted/50">·</span>
                        )}
                      </span>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
          {rs && (
            <p className="mt-2 font-mono text-[11px] text-muted">
              prev = {rs.prev < 0 ? "null" : nodes[rs.prev].val} · curr = {rs.curr < 0 ? "null" : nodes[rs.curr].val} · next ={" "}
              {rs.next === null || rs.line === 1 ? "—" : rs.next < 0 ? "null" : nodes[rs.next].val}
            </p>
          )}
        </div>
        {rs && <CodeTrace code={REVERSE_CODE} activeLine={rs.line} className="lg:w-72" />}
      </div>

      <StepNote>{rs ? rs.note : note}</StepNote>
    </VizFrame>
  );
}
