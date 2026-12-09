"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CodeTrace, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { Pill, type PillTone } from "./_shared";
import { cn } from "@/lib/utils";

type Deps = "dep" | "empty" | "none";
type Phase = "render" | "commit" | "paint" | "cleanup" | "effect";
const PHASES: { id: Phase; label: string }[] = [
  { id: "render", label: "Render" },
  { id: "commit", label: "Commit DOM" },
  { id: "paint", label: "Browser paints" },
  { id: "cleanup", label: "Cleanup (old)" },
  { id: "effect", label: "Effect (new)" },
];
const TONE: Record<Phase, PillTone> = { render: "accent", commit: "neutral", paint: "neutral", cleanup: "warning", effect: "success" };

interface Log {
  id: number;
  phase: Phase;
  text: string;
}

interface Sim {
  mounted: boolean;
  userId: number;
  theme: "light" | "dark";
  /** userId captured by the currently active effect (null = no effect). */
  effectUser: number | null;
  ran: Phase[];
  log: Log[];
  note: string;
}

const INITIAL: Sim = { mounted: false, userId: 1, theme: "light", effectUser: null, ran: [], log: [], note: "The component is not mounted yet. Press Mount." };

const DEP_LABEL: Record<Deps, string> = { dep: "[userId]", empty: "[]", none: "(none)" };

function codeFor(d: Deps) {
  const tail = d === "none" ? "});" : `}, ${DEP_LABEL[d]});`;
  return `function Profile({ userId }) {
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    log("subscribe", userId);
    return () => log("unsubscribe", userId);
  ${tail}
  return <Card id={userId} theme={theme} />;
}`;
}

export default function UseEffectViz() {
  const [deps, setDeps] = useState<Deps>("dep");
  const [sim, setSim] = useState<Sim>(INITIAL);
  const [nextId, setNextId] = useState(1);

  const apply = (action: "mount" | "user" | "theme" | "unmount") => {
    let id = nextId;
    const entries: Log[] = [];
    const push = (phase: Phase, text: string) => entries.push({ id: id++, phase, text });
    const s = { ...sim };
    let ran: Phase[] = [];
    let note = "";

    if (action === "unmount") {
      push("commit", "DOM removed");
      push("cleanup", `unsubscribe ${s.effectUser}`);
      ran = ["commit", "cleanup"];
      note = `Unmount: React removes the DOM, then runs the last cleanup (still holding userId ${s.effectUser}). Every effect is always cleaned up.`;
      Object.assign(s, { mounted: false, effectUser: null });
    } else {
      const isMount = action === "mount";
      if (action === "user") s.userId = s.userId + 1;
      if (action === "theme") s.theme = s.theme === "light" ? "dark" : "light";
      if (isMount) s.mounted = true;
      push("render", `render (userId=${s.userId}, theme=${s.theme})`);
      push("commit", isMount ? "DOM inserted" : "DOM patched");
      push("paint", "screen updated");
      ran = ["render", "commit", "paint"];
      const shouldRun = isMount || deps === "none" || (deps === "dep" && action === "user");
      if (shouldRun) {
        if (!isMount) {
          push("cleanup", `unsubscribe ${s.effectUser}`);
          ran.push("cleanup");
        }
        push("effect", `subscribe ${s.userId}`);
        ran.push("effect");
        s.effectUser = s.userId;
      }
      if (isMount) note = "Mount: render → commit → paint, then the effect runs once after the browser paints. Cleanup has nothing to undo yet.";
      else if (shouldRun)
        note =
          deps === "none"
            ? "No dependency array: the effect re-runs after every render. React first runs the previous cleanup (old values), then the new effect."
            : `userId changed, so ${DEP_LABEL[deps]} differs (Object.is). Cleanup runs with the OLD userId, then the effect runs with the new one.`;
      else
        note =
          deps === "empty" && action === "user"
            ? `With [] the effect never re-runs. It is still subscribed to userId ${s.effectUser} while the screen shows ${s.userId} — a stale effect bug.`
            : `theme isn't a dependency, so React compares ${DEP_LABEL[deps]} with the previous render, finds no change and skips cleanup and effect.`;
    }
    s.ran = ran;
    s.note = note;
    s.log = [...sim.log, ...entries].slice(-8);
    setNextId(id);
    setSim(s);
  };

  return (
    <VizFrame
      title="useEffect lifecycle"
      description="Choose a dependency array, then mount, update and unmount the component."
      controls={
        <Segmented
          label="Dependency array"
          value={deps}
          onChange={(d) => {
            setDeps(d);
            setSim(INITIAL);
          }}
          options={(Object.keys(DEP_LABEL) as Deps[]).map((d) => ({ value: d, label: DEP_LABEL[d] }))}
        />
      }
      footer={
        <div className="flex flex-wrap gap-2">
          <VizButton onClick={() => apply("mount")} disabled={sim.mounted}>Mount</VizButton>
          <VizButton onClick={() => apply("user")} disabled={!sim.mounted}>userId → {sim.userId + 1}</VizButton>
          <VizButton onClick={() => apply("theme")} disabled={!sim.mounted}>Toggle theme</VizButton>
          <VizButton onClick={() => apply("unmount")} disabled={!sim.mounted}>Unmount</VizButton>
        </div>
      }
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <CodeTrace code={codeFor(deps)} activeLine={6} />
        <div className="flex flex-col gap-3">
          <ol className="grid grid-cols-5 gap-1" aria-label="Phases of the last action">
            {PHASES.map((p, i) => {
              const on = sim.ran.includes(p.id);
              return (
                <motion.li
                  key={`${p.id}-${sim.log.length}-${sim.log.at(-1)?.id ?? 0}`}
                  initial={{ opacity: 0.4 }}
                  animate={{ opacity: on ? 1 : 0.45 }}
                  transition={{ duration: 0.2, delay: on ? sim.ran.indexOf(p.id) * 0.06 : 0 }}
                  className={cn(
                    "rounded-md border px-1 py-1.5 text-center text-[10px] leading-tight",
                    on ? "border-accent bg-accent-soft text-fg" : "border-dashed border-line text-muted",
                  )}
                  aria-label={`${i + 1}. ${p.label}: ${on ? "ran" : "skipped"}`}
                >
                  {p.label}
                </motion.li>
              );
            })}
          </ol>
          <div className="flex flex-wrap gap-2 text-xs">
            <Pill tone={sim.mounted ? "success" : "neutral"}>{sim.mounted ? "mounted" : "unmounted"}</Pill>
            <Pill>props.userId={sim.userId}</Pill>
            <Pill>theme={sim.theme}</Pill>
            <Pill tone={sim.effectUser !== null && sim.effectUser !== sim.userId ? "danger" : "teal"}>
              subscribed to: {sim.effectUser ?? "—"}
            </Pill>
          </div>
          <div className="min-h-32 rounded-lg border border-code-line bg-code p-2 font-mono text-[11px] text-code-fg" aria-label="Console">
            <AnimatePresence initial={false}>
              {sim.log.map((l) => (
                <motion.div key={l.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="flex gap-2">
                  <Pill tone={TONE[l.phase]} className="w-16 justify-center">{l.phase}</Pill>
                  <span className="self-center">{l.text}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {sim.log.length === 0 && <span className="opacity-60">{"// console"}</span>}
          </div>
        </div>
      </div>
      <StepNote>{sim.note}</StepNote>
    </VizFrame>
  );
}
