"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CodeTrace, Segmented, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";

const CODE = `class Animal {
  speak() { return "..."; }
  eat() { return "nom"; }
}
class Dog extends Animal {
  speak() { return "Woof"; }
}
const rex = new Dog();
rex.name = "Rex";`;

interface Obj {
  id: string;
  title: string;
  props: { key: string; val: string }[];
}

const BASE: Obj[] = [
  { id: "rex", title: "rex (instance)", props: [{ key: "name", val: '"Rex"' }] },
  { id: "dog", title: "Dog.prototype", props: [{ key: "constructor", val: "Dog" }, { key: "speak", val: "ƒ → \"Woof\"" }] },
  { id: "animal", title: "Animal.prototype", props: [{ key: "constructor", val: "Animal" }, { key: "speak", val: "ƒ → \"...\"" }, { key: "eat", val: "ƒ → \"nom\"" }] },
  { id: "object", title: "Object.prototype", props: [{ key: "toString", val: "ƒ" }, { key: "hasOwnProperty", val: "ƒ" }] },
];

const LOOKUPS = ["name", "speak", "eat", "toString", "fly"] as const;
type Lookup = (typeof LOOKUPS)[number];
const OPTIONS = LOOKUPS.map((k) => ({ value: k, label: `.${k}` }));

interface Step {
  at: number; // index in chain being inspected; chain.length means null
  found: boolean;
  note: string;
}

function buildSteps(chain: Obj[], key: string): Step[] {
  const steps: Step[] = [];
  for (let i = 0; i < chain.length; i++) {
    const hit = chain[i].props.find((p) => p.key === key);
    if (hit) {
      const shadow = chain.slice(i + 1).some((o) => o.props.some((p) => p.key === key));
      steps.push({
        at: i,
        found: true,
        note: `Found "${key}" on ${chain[i].title} → ${hit.val}. Lookup stops here${shadow ? `; the copy further up the chain is shadowed and never reached` : ""}.`,
      });
      return steps;
    }
    const next = i + 1 < chain.length ? chain[i + 1].title : "null";
    steps.push({ at: i, found: false, note: `${chain[i].title} has no own "${key}". Follow its [[Prototype]] link to ${next}.` });
  }
  steps.push({ at: chain.length, found: false, note: `Reached null: the end of the chain. rex.${key} evaluates to undefined (calling it would throw a TypeError).` });
  return steps;
}

export default function PrototypeChainViz() {
  const [key, setKey] = useState<Lookup>("speak");
  const [ownSpeak, setOwnSpeak] = useState(false);
  return <Inner key={`${key}-${ownSpeak}`} lookup={key} onLookup={setKey} ownSpeak={ownSpeak} onToggle={() => setOwnSpeak((v) => !v)} />;
}

function Inner({ lookup, onLookup, ownSpeak, onToggle }: { lookup: Lookup; onLookup: (k: Lookup) => void; ownSpeak: boolean; onToggle: () => void }) {
  const chain = ownSpeak ? [{ ...BASE[0], props: [...BASE[0].props, { key: "speak", val: 'ƒ → "I am Rex"' }] }, ...BASE.slice(1)] : BASE;
  const steps = buildSteps(chain, lookup);
  const stepper = useStepper(steps.length, 1100);
  const s = steps[stepper.step];
  const reduce = useReducedMotion();

  return (
    <VizFrame
      title="Prototype chain lookup"
      description="Property access walks [[Prototype]] links until it finds the key or hits null."
      controls={
        <>
          <Segmented label="Property to look up" value={lookup} onChange={onLookup} options={OPTIONS} />
          <VizButton active={ownSpeak} onClick={onToggle}>
            {ownSpeak ? "Remove rex.speak" : "Add own rex.speak"}
          </VizButton>
        </>
      }
      footer={<StepControls stepper={stepper} />}
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <CodeTrace code={ownSpeak ? `${CODE}\nrex.speak = () => "I am Rex";` : CODE} />
        <ol className="flex flex-col items-stretch" aria-label="Prototype chain">
          {[...chain, null].map((o, i) => {
            const active = s.at === i;
            const visited = i < s.at;
            return (
              <li key={o ? o.id : "null"} className="flex flex-col items-center">
                {i > 0 && (
                  <span className="my-0.5 font-mono text-[10px] text-muted" aria-hidden>
                    ↓ [[Prototype]]
                  </span>
                )}
                {o ? (
                  <motion.div
                    animate={active && !reduce ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                    transition={{ duration: 0.25 }}
                    className={cn(
                      "w-full rounded-lg border px-3 py-2 transition-colors",
                      active ? (s.found ? "border-success bg-success-soft" : "border-accent bg-accent-soft") : visited ? "border-line bg-surface-2 opacity-70" : "border-line bg-surface",
                    )}
                    aria-current={active ? "step" : undefined}
                  >
                    <p className="text-xs font-semibold text-fg">{o.title}</p>
                    <ul className="mt-1 flex flex-wrap gap-1.5">
                      {o.props.map((p) => (
                        <li
                          key={p.key}
                          className={cn(
                            "rounded border px-1.5 py-0.5 font-mono text-[11px]",
                            active && p.key === lookup && s.found ? "border-success bg-surface text-success" : "border-line bg-surface-2 text-fg-2",
                          )}
                        >
                          {p.key}: {p.val}
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                ) : (
                  <div className={cn("rounded-md border px-3 py-1 font-mono text-xs", active ? "border-danger bg-danger-soft text-danger" : "border-line text-muted")}>null</div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
