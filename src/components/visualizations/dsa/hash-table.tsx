"use client";

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { StepNote, VizButton, VizFrame } from "../viz-kit";

const MAX_LOAD = 0.75;
const SAMPLES = ["cat", "dog", "act", "owl", "bee", "god", "ant", "elk", "yak", "cow", "emu", "fox", "tac", "pig"];

/** Deliberately simple, visible hash: sum of character codes. */
function charSum(key: string) {
  let s = 0;
  for (const ch of key) s += ch.charCodeAt(0);
  return s;
}
const bucketOf = (key: string, m: number) => charSum(key) % m;

function build(keys: string[], m: number): string[][] {
  const b: string[][] = Array.from({ length: m }, () => []);
  for (const k of keys) b[bucketOf(k, m)].push(k);
  return b;
}

export default function HashTableViz() {
  const reduce = useReducedMotion();
  const [m, setM] = useState(4);
  const [keys, setKeys] = useState<string[]>(["cat", "dog"]);
  const [input, setInput] = useState("act");
  const [sampleIdx, setSampleIdx] = useState(2);
  const [autoResize, setAutoResize] = useState(true);
  const [focus, setFocus] = useState<{ key: string; bucket: number; probed: string[]; found: boolean | null } | null>(null);
  const [note, setNote] = useState(
    "Each key is hashed to a bucket index. Keys that land in the same bucket (a collision) are chained in a small list.",
  );

  const buckets = build(keys, m);
  const load = keys.length / m;
  const longest = Math.max(...buckets.map((b) => b.length));

  function formula(key: string, mm: number) {
    const codes = [...key].map((c) => `${c}(${c.charCodeAt(0)})`).join(" + ");
    return `${codes} = ${charSum(key)}; ${charSum(key)} % ${mm} = ${bucketOf(key, mm)}`;
  }

  function insert(raw: string) {
    const key = raw.trim().toLowerCase().slice(0, 8);
    if (!key) return setNote("Type a key first.");
    const b = bucketOf(key, m);
    if (keys.includes(key)) {
      setFocus({ key, bucket: b, probed: buckets[b].slice(0, buckets[b].indexOf(key) + 1), found: true });
      return setNote(`"${key}" already exists in bucket ${b}; a map would overwrite its value, not add a duplicate.`);
    }
    if (keys.length >= 16) return setNote("This demo holds at most 16 keys.");
    const next = [...keys, key];
    const collided = buckets[b].length > 0;
    let msg = `hash("${key}"): ${formula(key, m)}. ${collided ? `Collision with [${buckets[b].join(", ")}], so it is appended to that chain.` : "Empty bucket, stored directly."}`;
    let newM = m;
    if (autoResize && next.length / m > MAX_LOAD) {
      newM = m * 2;
      const moved = next.filter((k) => bucketOf(k, m) !== bucketOf(k, newM)).length;
      msg += ` Load factor ${next.length}/${m} = ${(next.length / m).toFixed(2)} > ${MAX_LOAD}: resize to ${newM} buckets and rehash every key (${moved} of ${next.length} changed bucket).`;
    }
    setKeys(next);
    setM(newM);
    setFocus({ key, bucket: bucketOf(key, newM), probed: [], found: null });
    setNote(msg);
  }

  function lookup(raw: string) {
    const key = raw.trim().toLowerCase();
    if (!key) return setNote("Type a key first.");
    const b = bucketOf(key, m);
    const chain = buckets[b];
    const pos = chain.indexOf(key);
    const probed = pos >= 0 ? chain.slice(0, pos + 1) : chain;
    setFocus({ key, bucket: b, probed, found: pos >= 0 });
    setNote(
      `get("${key}"): ${formula(key, m)}. Walked ${probed.length} key${probed.length === 1 ? "" : "s"} in bucket ${b}: ${
        pos >= 0 ? "found." : "not present."
      } Only one bucket is searched, which is why lookups are O(1) on average.`,
    );
  }

  function remove(raw: string) {
    const key = raw.trim().toLowerCase();
    if (!keys.includes(key)) return lookup(key);
    setKeys(keys.filter((k) => k !== key));
    setFocus(null);
    setNote(`delete("${key}"): hashed to bucket ${bucketOf(key, m)} and unlinked from its chain.`);
  }

  function addSample() {
    const k = SAMPLES[sampleIdx % SAMPLES.length];
    setSampleIdx(sampleIdx + 1);
    setInput(k);
    insert(k);
  }

  function reset() {
    setKeys([]);
    setM(4);
    setFocus(null);
    setSampleIdx(0);
    setNote("Empty table with 4 buckets.");
  }

  return (
    <VizFrame
      title="Hash table with chaining"
      description="Insert, look up and delete keys. Watch collisions chain and the table resize."
      controls={
        <>
          <VizButton onClick={() => setAutoResize(!autoResize)} active={autoResize}>
            Auto-resize {autoResize ? "on" : "off"}
          </VizButton>
          <VizButton onClick={reset}>Clear</VizButton>
        </>
      }
      footer={
        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
          <span>n = {keys.length}</span>
          <span>buckets = {m}</span>
          <span className={cn(load > MAX_LOAD ? "text-danger" : load > 0.5 ? "text-warning" : "text-success")}>
            load factor = {load.toFixed(2)}
          </span>
          <span>longest chain = {longest}</span>
        </div>
      }
    >
      <form
        className="mb-3 flex flex-wrap items-end gap-2 text-xs"
        onSubmit={(e) => {
          e.preventDefault();
          insert(input);
        }}
      >
        <label className="flex flex-col gap-1 text-muted">
          Key
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={8}
            className="h-7 w-24 rounded-md border border-line bg-surface px-2 font-mono text-fg"
          />
        </label>
        <VizButton type="submit" variant="primary">Insert</VizButton>
        <VizButton onClick={() => lookup(input)}>Get</VizButton>
        <VizButton onClick={() => remove(input)}>Delete</VizButton>
        <VizButton onClick={addSample}>Add sample key</VizButton>
      </form>

      <p className="mb-3 rounded-md border border-code-line bg-code px-3 py-1.5 font-mono text-[11.5px] text-code-fg">
        hash(key) = (sum of char codes) % {m}
        {focus && <span className="block opacity-80">{formula(focus.key, m)}</span>}
      </p>

      <LayoutGroup>
        <ol className="flex flex-col gap-1.5" aria-label="Buckets">
          {buckets.map((chain, i) => {
            const active = focus?.bucket === i;
            return (
              <motion.li
                key={`b${i}`}
                layout={!reduce ? "position" : false}
                className={cn(
                  "flex min-h-9 items-center gap-2 rounded-md border px-2 py-1 transition-colors",
                  active ? "border-accent bg-accent-soft/60" : "border-line bg-surface-2/50",
                )}
              >
                <span className="w-7 shrink-0 font-mono text-xs text-muted">[{i}]</span>
                <div className="flex min-w-0 flex-wrap items-center gap-1">
                  <AnimatePresence initial={false}>
                    {chain.map((k, j) => {
                      const probed = active && focus.probed.includes(k);
                      const hit = active && focus.found && k === focus.key;
                      return (
                        <motion.span
                          key={k}
                          layoutId={reduce ? undefined : `k-${k}`}
                          initial={reduce ? false : { opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="flex items-center gap-1"
                        >
                          {j > 0 && <span className="text-[10px] text-muted" aria-hidden>→</span>}
                          <span
                            className={cn(
                              "rounded border px-1.5 py-0.5 font-mono text-xs",
                              hit
                                ? "border-success bg-success-soft text-success"
                                : probed
                                  ? "border-warning bg-warning-soft text-fg"
                                  : focus?.key === k && focus.found === null
                                    ? "border-accent bg-surface text-accent"
                                    : "border-line bg-surface text-fg-2",
                            )}
                          >
                            {k}
                          </span>
                        </motion.span>
                      );
                    })}
                  </AnimatePresence>
                  {chain.length === 0 && <span className="text-[11px] text-muted">empty</span>}
                </div>
                {chain.length > 1 && (
                  <span className="ml-auto shrink-0 rounded bg-warning-soft px-1.5 text-[10px] text-warning">
                    {chain.length - 1} collision{chain.length > 2 ? "s" : ""}
                  </span>
                )}
              </motion.li>
            );
          })}
        </ol>
      </LayoutGroup>

      <StepNote>{note}</StepNote>
      <p className="mt-2 text-xs text-muted">
        Tip: anagrams like cat / act / tac have the same character sum, so this weak hash always collides on them. Real hash
        functions mix bits so similar keys spread out.
      </p>
    </VizFrame>
  );
}
