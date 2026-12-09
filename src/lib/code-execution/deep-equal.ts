/**
 * Structural equality used by exercise tests.
 * - Objects compare by own enumerable keys (order-insensitive).
 * - Arrays compare element-wise (order-sensitive).
 * - Map/Set compare by contents.
 * - NaN equals NaN; -0 equals 0.
 * - `looseNumbers` treats numeric strings and numbers as equal (used for SQL
 *   results, where NUMERIC/BIGINT columns may arrive as strings).
 */
export function deepEqual(a: unknown, b: unknown, opts: { looseNumbers?: boolean } = {}): boolean {
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number") {
    if (Number.isNaN(a) && Number.isNaN(b)) return true;
    return opts.looseNumbers ? Math.abs(a - b) < 1e-6 : a === b;
  }
  if (opts.looseNumbers) {
    const na = toNumber(a);
    const nb = toNumber(b);
    if (na !== null && nb !== null) return Math.abs(na - nb) < 1e-6;
  }
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;

  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i], opts));
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !deepEqual(v, b.get(k), opts)) return false;
    return true;
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set) || !(b instanceof Set) || a.size !== b.size) return false;
    for (const v of a) if (!b.has(v)) return false;
    return true;
  }
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], opts));
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "string" && v.trim() !== "" && /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v.trim())) return Number(v);
  return null;
}

/** Compare SQL result rows against expected rows. */
export function rowsEqual(actual: Record<string, unknown>[], expected: Record<string, unknown>[], orderMatters: boolean): boolean {
  if (actual.length !== expected.length) return false;
  const norm = (rows: Record<string, unknown>[]) => rows.map((r) => normaliseRow(r));
  const a = norm(actual);
  const e = norm(expected);
  if (orderMatters) return a.every((row, i) => deepEqual(row, e[i], { looseNumbers: true }));
  const remaining = [...e];
  for (const row of a) {
    const idx = remaining.findIndex((r) => deepEqual(row, r, { looseNumbers: true }));
    if (idx === -1) return false;
    remaining.splice(idx, 1);
  }
  return true;
}

function normaliseRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) out[k] = v.toISOString();
    else if (typeof v === "bigint") out[k] = Number(v);
    else out[k] = v;
  }
  return out;
}
