"use client";

/** Small deterministic PRNG (mulberry32). Call only from event handlers / initialisers with a fixed seed. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` integers in [min, max], optionally distinct. */
export function randomInts(seed: number, count: number, min: number, max: number, distinct = false): number[] {
  const rnd = mulberry32(seed);
  const out: number[] = [];
  let guard = 0;
  while (out.length < count && guard++ < 10_000) {
    const v = min + Math.floor(rnd() * (max - min + 1));
    if (distinct && out.includes(v)) continue;
    out.push(v);
  }
  return out;
}

/** Small "counter" chip used for comparisons, swaps, etc. */
export function Counter({ label, value, tone = "default" }: { label: string; value: number | string; tone?: "default" | "accent" | "warning" | "success" }) {
  const toneCls =
    tone === "accent" ? "text-accent" : tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-fg";
  return (
    <div className="rounded-md border border-line bg-surface-2/60 px-2.5 py-1">
      <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
      <div className={`font-mono text-sm font-semibold tabular-nums ${toneCls}`}>{value}</div>
    </div>
  );
}
