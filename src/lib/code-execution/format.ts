/**
 * Console-style value formatting, modelled on Node's `util.inspect` for the
 * common cases (always single-line). Lesson `expectedOutput` strings are
 * written against this formatter, and the content validator enforces it.
 *
 *   formatValue("hi")            -> hi            (top-level strings are raw)
 *   formatValue(["a", 1])        -> [ 'a', 1 ]
 *   formatValue({ a: 1 })        -> { a: 1 }
 *   formatValue({})              -> {}
 *   formatValue(new Map([[1,2]]))-> Map(1) { 1 => 2 }
 *   formatValue(new Set([1]))    -> Set(1) { 1 }
 *   formatValue(() => {})        -> [Function (anonymous)]
 *   formatValue(10n)             -> 10n
 *   formatValue(new Error("x"))  -> Error: x
 */

const MAX_DEPTH = 4;
const MAX_ITEMS = 100;

const IDENT = /^[A-Za-z_$][\w$]*$/;

function formatKey(key: string | symbol): string {
  if (typeof key === "symbol") return `[${key.toString()}]`;
  return IDENT.test(key) ? key : `'${key.replace(/'/g, "\\'")}'`;
}

function quote(s: string): string {
  if (!s.includes("'")) return `'${s}'`;
  if (!s.includes('"')) return `"${s}"`;
  if (!s.includes("`")) return `\`${s}\``;
  return `'${s.replace(/'/g, "\\'")}'`;
}

function ctorName(obj: object): string | null {
  try {
    const proto = Object.getPrototypeOf(obj);
    if (proto === null) return null;
    const name = proto?.constructor?.name;
    return typeof name === "string" ? name : null;
  } catch {
    return null;
  }
}

function inner(value: unknown, depth: number, seen: Set<object>): string {
  switch (typeof value) {
    case "string":
      return quote(value);
    case "number":
      return Object.is(value, -0) ? "-0" : String(value);
    case "bigint":
      return `${value}n`;
    case "boolean":
      return String(value);
    case "undefined":
      return "undefined";
    case "symbol":
      return value.toString();
    case "function": {
      const fn = value as { name?: string; toString(): string };
      const isClass = /^class[\s{]/.test(Function.prototype.toString.call(value));
      const name = fn.name || "(anonymous)";
      return isClass ? `[class ${name}]` : `[Function: ${name}]`.replace("[Function: (anonymous)]", "[Function (anonymous)]");
    }
  }
  if (value === null) return "null";
  const obj = value as object;
  if (seen.has(obj)) return "[Circular *1]";

  if (obj instanceof Date) return Number.isNaN(obj.getTime()) ? "Invalid Date" : obj.toISOString();
  if (obj instanceof RegExp) return obj.toString();
  if (obj instanceof Error) return obj.stack && depth === 0 ? `${obj.name}: ${obj.message}` : `[${obj.name}: ${obj.message}]`;
  if (typeof Promise !== "undefined" && obj instanceof Promise) return "Promise { <pending> }";
  if (typeof WeakMap !== "undefined" && obj instanceof WeakMap) return "WeakMap { <items unknown> }";
  if (typeof WeakSet !== "undefined" && obj instanceof WeakSet) return "WeakSet { <items unknown> }";

  if (depth > MAX_DEPTH) {
    if (Array.isArray(obj)) return "[Array]";
    return `[${ctorName(obj) ?? "Object"}]`;
  }

  seen.add(obj);
  try {
    if (Array.isArray(obj)) {
      if (obj.length === 0) return "[]";
      const parts: string[] = [];
      let holes = 0;
      const limit = Math.min(obj.length, MAX_ITEMS);
      for (let i = 0; i < limit; i++) {
        if (!(i in obj)) {
          holes++;
          continue;
        }
        if (holes) {
          parts.push(`<${holes} empty item${holes > 1 ? "s" : ""}>`);
          holes = 0;
        }
        parts.push(inner(obj[i], depth + 1, seen));
      }
      if (holes) parts.push(`<${holes} empty item${holes > 1 ? "s" : ""}>`);
      if (obj.length > MAX_ITEMS) parts.push(`... ${obj.length - MAX_ITEMS} more items`);
      return `[ ${parts.join(", ")} ]`;
    }
    if (obj instanceof Map) {
      if (obj.size === 0) return "Map(0) {}";
      const parts = [...obj.entries()].slice(0, MAX_ITEMS).map(([k, v]) => `${inner(k, depth + 1, seen)} => ${inner(v, depth + 1, seen)}`);
      return `Map(${obj.size}) { ${parts.join(", ")} }`;
    }
    if (obj instanceof Set) {
      if (obj.size === 0) return "Set(0) {}";
      const parts = [...obj.values()].slice(0, MAX_ITEMS).map((v) => inner(v, depth + 1, seen));
      return `Set(${obj.size}) { ${parts.join(", ")} }`;
    }
    if (ArrayBuffer.isView(obj) && !(obj instanceof DataView)) {
      const arr = Array.from(obj as unknown as ArrayLike<number>);
      return `${ctorName(obj)}(${arr.length}) [ ${arr.join(", ")} ]`;
    }

    const keys: (string | symbol)[] = [...Object.keys(obj), ...Object.getOwnPropertySymbols(obj).filter((s) => Object.prototype.propertyIsEnumerable.call(obj, s))];
    const name = ctorName(obj);
    const prefix = name === null ? "[Object: null prototype] " : name && name !== "Object" ? `${name} ` : "";
    if (keys.length === 0) return `${prefix}{}`;
    const parts: string[] = [];
    for (const key of keys.slice(0, MAX_ITEMS)) {
      const desc = Object.getOwnPropertyDescriptor(obj, key);
      let rendered: string;
      if (desc && (desc.get || desc.set) && !("value" in desc)) {
        rendered = desc.get && desc.set ? "[Getter/Setter]" : desc.get ? "[Getter]" : "[Setter]";
      } else {
        rendered = inner((obj as Record<string | symbol, unknown>)[key], depth + 1, seen);
      }
      parts.push(`${formatKey(key)}: ${rendered}`);
    }
    if (keys.length > MAX_ITEMS) parts.push(`... ${keys.length - MAX_ITEMS} more properties`);
    return `${prefix}{ ${parts.join(", ")} }`;
  } finally {
    seen.delete(obj);
  }
}

export function formatValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return inner(value, 0, new Set());
  } catch {
    return String(value);
  }
}

/** Format console arguments, supporting %s %d %i %f %o %O %j placeholders like Node. */
export function formatArgs(args: unknown[]): string {
  if (args.length === 0) return "";
  const [first, ...rest] = args;
  if (typeof first === "string" && /%[sdifoOjc%]/.test(first)) {
    let idx = 0;
    const out = first.replace(/%([sdifoOjc%])/g, (m, flag: string) => {
      if (flag === "%") return "%";
      if (idx >= rest.length) return m;
      const arg = rest[idx++];
      switch (flag) {
        case "s":
          return typeof arg === "string" ? arg : formatValue(arg);
        case "d":
        case "i":
          return typeof arg === "bigint" ? `${arg}n` : String(flag === "i" ? Math.trunc(Number(arg)) : Number(arg));
        case "f":
          return String(Number(arg));
        case "j":
          try {
            return JSON.stringify(arg);
          } catch {
            return "[Circular]";
          }
        case "c":
          return "";
        default:
          return inner(arg, 0, new Set());
      }
    });
    return [out, ...rest.slice(idx).map(formatValue)].join(" ");
  }
  return args.map(formatValue).join(" ");
}
