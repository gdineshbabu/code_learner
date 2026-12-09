"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { VizFrame, useStepper, StepControls, Segmented, StepNote } from "../viz-kit";
import { cn } from "@/lib/utils";

const CODE_LINES = [
  { scope: 2, text: 'const app = "Shop";' },
  { scope: 2, text: "let x = 1;" },
  { scope: 2, text: "function outer() {" },
  { scope: 1, text: "  let x = 10;" },
  { scope: 1, text: '  const user = "Ada";' },
  { scope: 1, text: "  function inner() {" },
  { scope: 0, text: "    const total = 3;" },
  { scope: 0, text: "    console.log(__ID__);" },
  { scope: 1, text: "  }" },
  { scope: 1, text: "  inner();" },
  { scope: 2, text: "}" },
  { scope: 2, text: "outer();" },
];

interface Scope {
  name: string;
  vars: { name: string; value: string }[];
}

const SCOPES: Scope[] = [
  { name: "inner() scope", vars: [{ name: "total", value: "3" }] },
  {
    name: "outer() scope",
    vars: [
      { name: "x", value: "10" },
      { name: "user", value: '"Ada"' },
      { name: "inner", value: "ƒ inner" },
    ],
  },
  {
    name: "Global scope",
    vars: [
      { name: "app", value: '"Shop"' },
      { name: "x", value: "1" },
      { name: "outer", value: "ƒ outer" },
    ],
  },
];

type Id = "total" | "user" | "x" | "app" | "price";
const IDS: { value: Id; label: string }[] = [
  { value: "total", label: "total" },
  { value: "user", label: "user" },
  { value: "x", label: "x" },
  { value: "app", label: "app" },
  { value: "price", label: "price" },
];

function findScope(id: Id): number {
  return SCOPES.findIndex((s) => s.vars.some((v) => v.name === id));
}

export default function ScopeChainViz() {
  const [id, setId] = useState<Id>("x");
  return <ScopeChainInner key={id} id={id} setId={setId} />;
}

function ScopeChainInner({ id, setId }: { id: Id; setId: (v: Id) => void }) {
  const reduce = useReducedMotion();
  const found = findScope(id);
  // One step per scope inspected, plus a final "result" step.
  const inspected = found === -1 ? SCOPES.length : found + 1;
  const stepper = useStepper(inspected + 1, 1100);
  const { step } = stepper;
  const isResult = step === inspected;
  const current = isResult ? (found === -1 ? -1 : found) : step;

  let note: string;
  if (isResult) {
    note =
      found === -1
        ? `"${id}" isn't declared in any scope on the chain, and the global scope has no outer scope, so the lookup throws ReferenceError: ${id} is not defined.`
        : `Resolved: ${id} = ${SCOPES[found].vars.find((v) => v.name === id)?.value} from the ${SCOPES[found].name}. Lookup stops at the first match${
            id === "x" ? ", so outer's x (10) shadows the global x (1)." : "."
          }`;
  } else {
    const s = SCOPES[step];
    const hit = s.vars.some((v) => v.name === id);
    note = hit
      ? `Check the ${s.name}: "${id}" is declared here. Found it.`
      : `Check the ${s.name}: no "${id}" here, so follow the link to the enclosing (outer) scope${step === SCOPES.length - 1 ? " — but there is none." : "."}`;
    if (step === 0) note = `The engine starts in the current scope (where the code runs). ` + note;
  }

  return (
    <VizFrame
      title="Scope chain lookup"
      description="Pick an identifier and walk the scope chain outward until it's found."
      controls={
        <>
          <Segmented label="Identifier to resolve" value={id} onChange={setId} options={IDS} />
          <StepControls stepper={stepper} />
        </>
      }
      footer={
        <span>
          Scopes are decided by where code is <em>written</em> (lexical scope), not where it is called. Inner scopes can see outward,
          never inward.
        </span>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <pre className="overflow-x-auto rounded-lg border border-code-line bg-code py-2 font-mono text-[12.5px] leading-6 text-code-fg">
          {CODE_LINES.map((l, i) => (
            <div
              key={i}
              className={cn("whitespace-pre px-3 transition-colors", !isResult && l.scope === current && "bg-accent/20")}
            >
              {l.text.replace("__ID__", id)}
            </div>
          ))}
        </pre>

        <ol className="flex flex-col gap-2" aria-label="Scope chain from innermost to outermost">
          {SCOPES.map((s, i) => {
            const active = i === current;
            const visited = i < step || (isResult && i <= (found === -1 ? SCOPES.length - 1 : found));
            return (
              <li key={s.name} className="flex flex-col items-stretch">
                <motion.div
                  animate={{ scale: active && !reduce ? 1.02 : 1 }}
                  transition={{ duration: 0.2 }}
                  className={cn(
                    "rounded-lg border px-3 py-2",
                    active ? "border-accent bg-accent-soft" : visited ? "border-line-strong bg-surface-2" : "border-line bg-surface",
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-semibold text-fg">{s.name}</span>
                    {visited && !active && <span className="text-[10px] text-muted">checked</span>}
                    {active && <span className="text-[10px] font-medium text-accent">looking here</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {s.vars.map((v) => {
                      const match = v.name === id && (active || (isResult && i === found));
                      return (
                        <span
                          key={v.name}
                          className={cn(
                            "rounded border px-1.5 py-0.5 font-mono text-[11px]",
                            match ? "border-success bg-success-soft text-success" : "border-line bg-surface text-fg-2",
                          )}
                        >
                          {v.name}: {v.value}
                        </span>
                      );
                    })}
                  </div>
                </motion.div>
                {i < SCOPES.length - 1 && (
                  <span className="py-0.5 text-center text-[10px] text-muted" aria-hidden>
                    ↓ outer
                  </span>
                )}
              </li>
            );
          })}
          <li className="text-center text-[10px] text-muted">↓ null (end of chain)</li>
        </ol>
      </div>

      {isResult && found === -1 && (
        <p className="mt-3 rounded-md border border-danger/40 bg-danger-soft px-3 py-1.5 font-mono text-xs text-danger">
          Uncaught ReferenceError: {id} is not defined
        </p>
      )}
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
