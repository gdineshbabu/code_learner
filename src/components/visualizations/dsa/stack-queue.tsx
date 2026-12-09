"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Lane, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";

type Mode = "stack" | "queue" | "deque";
interface Item {
  id: number;
  label: string;
}

const CAP = 8;
const LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export default function StackQueueViz() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>("stack");
  const [counter, setCounter] = useState(0);
  const [stack, setStack] = useState<Item[]>([]);
  const [queue, setQueue] = useState<Item[]>([]);
  // Circular buffer deque: fixed array, head index and size.
  const [buf, setBuf] = useState<(Item | null)[]>(() => Array.from({ length: CAP }, () => null));
  const [head, setHead] = useState(0);
  const [size, setSize] = useState(0);
  const [note, setNote] = useState("Stack: last in, first out. push and pop both happen at the top in O(1).");
  const [lastOut, setLastOut] = useState<string | null>(null);

  function make(): Item {
    const item = { id: counter, label: LABELS[counter % 26] + (counter >= 26 ? Math.floor(counter / 26) : "") };
    setCounter(counter + 1);
    return item;
  }

  function switchMode(m: Mode) {
    setMode(m);
    setLastOut(null);
    setNote(
      m === "stack"
        ? "Stack: last in, first out. push and pop both happen at the top in O(1)."
        : m === "queue"
          ? "Queue: first in, first out. enqueue at the rear, dequeue from the front, both O(1)."
          : "Deque on a circular buffer: a fixed array plus a head index and size. Indices wrap with modulo, so no element ever shifts.",
    );
  }

  // ---- stack / queue ops
  const push = () => {
    if (stack.length >= CAP) return setNote(`Stack overflow: this stack holds at most ${CAP} items.`);
    const it = make();
    setStack([...stack, it]);
    setNote(`push(${it.label}): placed on top. Size is now ${stack.length + 1}.`);
  };
  const pop = () => {
    if (!stack.length) return setNote("pop() on an empty stack: underflow. Real code would throw or return undefined.");
    const top = stack[stack.length - 1];
    setStack(stack.slice(0, -1));
    setLastOut(top.label);
    setNote(`pop() returned ${top.label}, the most recently pushed item (LIFO).`);
  };
  const enqueue = () => {
    if (queue.length >= CAP) return setNote(`Queue full: capacity ${CAP}.`);
    const it = make();
    setQueue([...queue, it]);
    setNote(`enqueue(${it.label}): joins at the rear. ${queue.length ? `${queue[0].label} is still first in line.` : "It is also the front."}`);
  };
  const dequeue = () => {
    if (!queue.length) return setNote("dequeue() on an empty queue: nothing waiting.");
    const front = queue[0];
    setQueue(queue.slice(1));
    setLastOut(front.label);
    setNote(`dequeue() returned ${front.label}, the oldest item (FIFO). Note: Array.shift() is O(n); a real queue uses a ring buffer or linked list.`);
  };

  // ---- circular deque ops
  const tail = (head + size - 1 + CAP) % CAP;
  const pushBack = () => {
    if (size === CAP) return setNote("Buffer full (size = capacity). A growable deque would allocate 2x and copy.");
    const it = make();
    const at = (head + size) % CAP;
    setBuf(buf.map((b, i) => (i === at ? it : b)));
    setSize(size + 1);
    setNote(`pushBack(${it.label}): write at (head + size) % ${CAP} = (${head} + ${size}) % ${CAP} = ${at}.`);
  };
  const pushFront = () => {
    if (size === CAP) return setNote("Buffer full (size = capacity). A growable deque would allocate 2x and copy.");
    const it = make();
    const at = (head - 1 + CAP) % CAP;
    setBuf(buf.map((b, i) => (i === at ? it : b)));
    setHead(at);
    setSize(size + 1);
    setNote(`pushFront(${it.label}): head moves back to (${head} - 1 + ${CAP}) % ${CAP} = ${at}${head === 0 ? ", wrapping to the end of the array" : ""}.`);
  };
  const popFront = () => {
    if (!size) return setNote("Deque is empty.");
    const it = buf[head]!;
    setBuf(buf.map((b, i) => (i === head ? null : b)));
    const nh = (head + 1) % CAP;
    setHead(nh);
    setSize(size - 1);
    setLastOut(it.label);
    setNote(`popFront() returned ${it.label}; head advances to (${head} + 1) % ${CAP} = ${nh}.`);
  };
  const popBack = () => {
    if (!size) return setNote("Deque is empty.");
    const it = buf[tail]!;
    setBuf(buf.map((b, i) => (i === tail ? null : b)));
    setSize(size - 1);
    setLastOut(it.label);
    setNote(`popBack() returned ${it.label} from slot (head + size - 1) % ${CAP} = ${tail}.`);
  };

  const pop_anim = reduce
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, scale: 0.85 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.85 } };

  const chip = "flex h-8 items-center justify-center rounded-md border font-mono text-sm";

  return (
    <VizFrame
      title="Stack, queue and circular deque"
      description="Push and pop, enqueue and dequeue, and see how a ring buffer wraps around."
      controls={
        <Segmented
          label="Structure"
          value={mode}
          onChange={switchMode}
          options={[
            { value: "stack", label: "Stack" },
            { value: "queue", label: "Queue" },
            { value: "deque", label: "Circular deque" },
          ]}
        />
      }
      footer={
        <span className="font-mono text-xs">
          {mode === "stack" && `size = ${stack.length} · top = ${stack.at(-1)?.label ?? "—"}`}
          {mode === "queue" && `size = ${queue.length} · front = ${queue[0]?.label ?? "—"} · rear = ${queue.at(-1)?.label ?? "—"}`}
          {mode === "deque" && `capacity = ${CAP} · head = ${head} · size = ${size} · tail = ${size ? tail : "—"}`}
          {lastOut && ` · last removed: ${lastOut}`}
        </span>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {mode === "stack" && (
          <>
            <VizButton variant="primary" onClick={push}>push()</VizButton>
            <VizButton onClick={pop}>pop()</VizButton>
          </>
        )}
        {mode === "queue" && (
          <>
            <VizButton variant="primary" onClick={enqueue}>enqueue()</VizButton>
            <VizButton onClick={dequeue}>dequeue()</VizButton>
          </>
        )}
        {mode === "deque" && (
          <>
            <VizButton onClick={pushFront}>pushFront()</VizButton>
            <VizButton variant="primary" onClick={pushBack}>pushBack()</VizButton>
            <VizButton onClick={popFront}>popFront()</VizButton>
            <VizButton onClick={popBack}>popBack()</VizButton>
          </>
        )}
      </div>

      {mode === "stack" && (
        <Lane title="Stack" hint="top ↑" className="mx-auto max-w-48">
          <ul className="flex min-h-72 flex-col-reverse justify-start gap-1.5" aria-label="Stack contents, bottom to top">
            <AnimatePresence initial={false}>
              {stack.map((it, i) => (
                <motion.li key={it.id} layout={!reduce} {...pop_anim} transition={{ duration: 0.2 }}
                  className={cn(chip, i === stack.length - 1 ? "border-accent bg-accent-soft text-fg" : "border-line bg-surface text-fg-2")}>
                  {it.label}
                  {i === stack.length - 1 && <span className="ml-2 text-[10px] text-accent">top</span>}
                </motion.li>
              ))}
            </AnimatePresence>
            {!stack.length && <li className="m-auto text-xs text-muted">empty</li>}
          </ul>
        </Lane>
      )}

      {mode === "queue" && (
        <Lane title="Queue" hint="front ← … ← rear">
          <ul className="flex min-h-14 flex-wrap items-center gap-1.5" aria-label="Queue contents, front to rear">
            <AnimatePresence initial={false} mode="popLayout">
              {queue.map((it, i) => (
                <motion.li key={it.id} layout={!reduce} {...pop_anim} transition={{ duration: 0.2 }}
                  className={cn(chip, "relative w-11", i === 0 ? "border-teal bg-teal-soft text-fg" : "border-line bg-surface text-fg-2", i === queue.length - 1 && i !== 0 && "border-accent")}>
                  {it.label}
                  {(i === 0 || i === queue.length - 1) && (
                    <span className="absolute -bottom-4 text-[9px] text-muted">{i === 0 ? "front" : "rear"}</span>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
            {!queue.length && <li className="text-xs text-muted">empty</li>}
          </ul>
        </Lane>
      )}

      {mode === "deque" && (
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,240px)_1fr]">
          <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-60" role="img" aria-label={`Ring of ${CAP} slots, head at ${head}, size ${size}`}>
            {buf.map((b, i) => {
              const a = (i / CAP) * Math.PI * 2 - Math.PI / 2;
              const x = 100 + Math.cos(a) * 72;
              const y = 100 + Math.sin(a) * 72;
              const used = b !== null;
              return (
                <g key={i}>
                  <motion.circle cx={x} cy={y} r={18} initial={false}
                    animate={{ opacity: used ? 1 : 0.6 }} transition={{ duration: 0.2 }}
                    className={cn("stroke-1", used ? "fill-accent-soft stroke-accent" : "fill-surface-2 stroke-line-strong", i === head && size > 0 && "stroke-teal")}
                    strokeWidth={i === head && size > 0 ? 2.5 : 1} />
                  <text x={x} y={y + 4} textAnchor="middle" className="fill-fg font-mono text-[12px]">{b?.label ?? ""}</text>
                  <text x={100 + Math.cos(a) * 100} y={100 + Math.sin(a) * 100 + 3} textAnchor="middle" className="fill-muted font-mono text-[9px]">{i}</text>
                </g>
              );
            })}
            <text x={100} y={96} textAnchor="middle" className="fill-muted text-[10px]">head {head}</text>
            <text x={100} y={110} textAnchor="middle" className="fill-muted text-[10px]">size {size}</text>
          </svg>
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Backing array</p>
            <ol className="grid grid-cols-8 gap-1" aria-label="Backing array slots">
              {buf.map((b, i) => (
                <li key={i} className="flex flex-col items-center gap-0.5">
                  <span className={cn(chip, "w-full text-xs", b ? "border-accent/60 bg-accent-soft text-fg" : "border-line bg-surface-2 text-muted")}>{b?.label ?? "·"}</span>
                  <span className="font-mono text-[9px] text-muted">{i}</span>
                  <span className="h-3 font-mono text-[9px]">
                    {size > 0 && i === head && <span className="text-teal">H</span>}
                    {size > 0 && i === tail && <span className="text-accent">T</span>}
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-muted">
              Logical order: <span className="font-mono text-fg-2">[{Array.from({ length: size }, (_, k) => buf[(head + k) % CAP]?.label).join(", ")}]</span>
            </p>
          </div>
        </div>
      )}

      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
