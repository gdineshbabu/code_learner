import { deepEqual } from "./deep-equal";
import { formatArgs, formatValue } from "./format";
import type { ExecError, LogEntry, LogLevel, RunResult, TestResult, TestSpec } from "./types";

/**
 * Executes learner JavaScript and collects console output and test results.
 *
 * This function does NOT provide isolation by itself. In the browser it runs
 * inside a dedicated, hardened Web Worker (see sandbox.worker.ts) that is
 * terminated by the main thread on timeout. The content validator runs it in
 * Node for authoring checks only.
 *
 * Learner code runs inside a function scope. Timers are wrapped so the runtime
 * can wait for pending callbacks (setTimeout/setInterval/promises) before
 * reporting, which makes event-loop examples print in the real order.
 */

const MAX_LOGS = 1000;
const MAX_LOG_LENGTH = 10_000;

/** Number of lines `new Function` adds before the body ("function anonymous(...\n) {\n"). */
const FUNCTION_HEADER_LINES = 2;

export interface ExecuteOptions {
  timeoutMs?: number;
  /** Lines prepended by preprocessing; subtracted from error line numbers. */
  lineOffset?: number;
}

export async function executeJavaScript(code: string, tests: TestSpec[] = [], options: ExecuteOptions = {}): Promise<RunResult> {
  const timeoutMs = options.timeoutMs ?? 4000;
  const start = Date.now();
  const logs: LogEntry[] = [];
  let truncated = false;
  let groupIndent = 0;
  const counters = new Map<string, number>();
  const timersLabel = new Map<string, number>();

  const push = (level: LogLevel, text: string) => {
    if (logs.length >= MAX_LOGS) {
      truncated = true;
      return;
    }
    const indented = groupIndent ? text.replace(/^/gm, "  ".repeat(groupIndent)) : text;
    logs.push({ level, text: indented.length > MAX_LOG_LENGTH ? indented.slice(0, MAX_LOG_LENGTH) + "…" : indented, t: Date.now() - start });
  };

  const sandboxConsole = {
    log: (...a: unknown[]) => push("log", formatArgs(a)),
    info: (...a: unknown[]) => push("info", formatArgs(a)),
    debug: (...a: unknown[]) => push("debug", formatArgs(a)),
    warn: (...a: unknown[]) => push("warn", formatArgs(a)),
    error: (...a: unknown[]) => push("error", formatArgs(a)),
    trace: (...a: unknown[]) => push("log", "Trace: " + formatArgs(a)),
    dir: (v: unknown) => push("log", formatValue(v)),
    table: (v: unknown) => push("log", formatTable(v)),
    group: (...a: unknown[]) => {
      if (a.length) push("log", formatArgs(a));
      groupIndent++;
    },
    groupCollapsed: (...a: unknown[]) => {
      if (a.length) push("log", formatArgs(a));
      groupIndent++;
    },
    groupEnd: () => {
      groupIndent = Math.max(0, groupIndent - 1);
    },
    count: (label = "default") => {
      const n = (counters.get(label) ?? 0) + 1;
      counters.set(label, n);
      push("log", `${label}: ${n}`);
    },
    countReset: (label = "default") => counters.delete(label),
    time: (label = "default") => timersLabel.set(label, performanceNow()),
    timeLog: (label = "default") => {
      const t = timersLabel.get(label);
      if (t !== undefined) push("log", `${label}: ${(performanceNow() - t).toFixed(3)}ms`);
    },
    timeEnd: (label = "default") => {
      const t = timersLabel.get(label);
      if (t !== undefined) {
        push("log", `${label}: ${(performanceNow() - t).toFixed(3)}ms`);
        timersLabel.delete(label);
      }
    },
    assert: (cond: unknown, ...a: unknown[]) => {
      if (!cond) push("error", "Assertion failed" + (a.length ? ": " + formatArgs(a) : ""));
    },
    clear: () => {
      logs.length = 0;
    },
  };

  // ---- Tracked timers -------------------------------------------------
  const pending = new Set<unknown>();
  const reportUncaught = (err: unknown) => push("error", "Uncaught " + describeError(err));
  const _setTimeout = (cb: unknown, ms?: number, ...args: unknown[]) => {
    if (typeof cb !== "function") throw new TypeError('The "callback" argument must be of type function');
    const id: unknown = setTimeout(() => {
      pending.delete(id);
      try {
        (cb as (...x: unknown[]) => void)(...args);
      } catch (err) {
        reportUncaught(err);
      }
    }, ms);
    pending.add(id);
    return id;
  };
  const _clearTimeout = (id: unknown) => {
    pending.delete(id);
    clearTimeout(id as ReturnType<typeof setTimeout>);
  };
  const _setInterval = (cb: unknown, ms?: number, ...args: unknown[]) => {
    if (typeof cb !== "function") throw new TypeError('The "callback" argument must be of type function');
    const id: unknown = setInterval(() => {
      try {
        (cb as (...x: unknown[]) => void)(...args);
      } catch (err) {
        reportUncaught(err);
      }
    }, Math.max(ms ?? 0, 1));
    pending.add(id);
    return id;
  };
  const _clearInterval = (id: unknown) => {
    pending.delete(id);
    clearInterval(id as ReturnType<typeof setInterval>);
  };
  const _setImmediate = (cb: (...x: unknown[]) => void, ...args: unknown[]) => _setTimeout(cb, 0, ...args);

  const injected: Record<string, unknown> = {
    console: sandboxConsole,
    setTimeout: _setTimeout,
    clearTimeout: _clearTimeout,
    setInterval: _setInterval,
    clearInterval: _clearInterval,
    setImmediate: _setImmediate,
    clearImmediate: _clearTimeout,
  };

  const testCalls = tests.map((t) => `async () => (${t.call ?? "undefined"}\n)`).join(",\n");
  const body = `${code}\n;return [${testCalls}];`;

  let error: ExecError | undefined;
  let testFns: (() => Promise<unknown>)[] = [];
  let timedOut = false;

  try {
    // AsyncFunction so learners can use top-level `await`. Code before the
    // first `await` still runs synchronously, preserving event-loop ordering.
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as FunctionConstructor;
    const fn = new AsyncFunction(...Object.keys(injected), body) as unknown as (...a: unknown[]) => Promise<(() => Promise<unknown>)[]>;
    testFns = (await withTimeout(fn(...Object.values(injected)), timeoutMs)) ?? [];
  } catch (err) {
    error = toExecError(err, (options.lineOffset ?? 0) + FUNCTION_HEADER_LINES);
  }

  // Wait for timers/promises scheduled by the top-level code to settle.
  timedOut = !(await waitForIdle(pending, start, timeoutMs));

  let results: TestResult[] | undefined;
  if (tests.length) {
    results = [];
    for (let i = 0; i < tests.length; i++) {
      const spec = tests[i];
      const expected = formatValue(spec.expected === undefined ? undefined : spec.expected);
      if (error) {
        results.push({ description: spec.description, passed: false, expected: quoteIfString(spec.expected, expected), actual: "—", error: `${error.name}: ${error.message}`, hidden: spec.hidden });
        continue;
      }
      try {
        const actual = await withTimeout(testFns[i](), Math.max(200, timeoutMs - (Date.now() - start)));
        await waitForIdle(pending, start, timeoutMs);
        const passed = deepEqual(actual, spec.expected);
        results.push({
          description: spec.description,
          passed,
          expected: quoteIfString(spec.expected, expected),
          actual: quoteIfString(actual, formatValue(actual)),
          hidden: spec.hidden,
        });
      } catch (err) {
        results.push({ description: spec.description, passed: false, expected: quoteIfString(spec.expected, expected), actual: "—", error: describeError(err), hidden: spec.hidden });
      }
    }
  }

  // Stop anything still scheduled (e.g. intervals the learner never cleared).
  for (const id of pending) {
    clearTimeout(id as ReturnType<typeof setTimeout>);
    clearInterval(id as ReturnType<typeof setInterval>);
  }
  if (timedOut) push("warn", `Execution stopped after ${timeoutMs / 1000}s: timers or intervals were still pending.`);

  return { logs, error, tests: results, durationMs: Date.now() - start, timedOut, truncated };
}

function quoteIfString(value: unknown, formatted: string): string {
  return typeof value === "string" ? JSON.stringify(value) : formatted;
}

function performanceNow(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

async function waitForIdle(pending: Set<unknown>, start: number, timeoutMs: number): Promise<boolean> {
  // Let already-queued microtasks run first.
  await new Promise((r) => setTimeout(r, 0));
  while (pending.size > 0) {
    if (Date.now() - start > timeoutMs) return false;
    await new Promise((r) => setTimeout(r, 5));
  }
  // Final flush for promise chains resolved by the last timer.
  await new Promise((r) => setTimeout(r, 0));
  return true;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`Test timed out after ${ms}ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      },
    );
  });
}

export function describeError(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return formatValue(err);
}

function toExecError(err: unknown, headerLines: number): ExecError {
  if (err instanceof Error) {
    let line: number | undefined;
    const m = err.stack?.match(/<anonymous>:(\d+):\d+/) ?? err.stack?.match(/eval.*?:(\d+):\d+/);
    if (m) {
      const n = Number(m[1]) - headerLines;
      if (n > 0) line = n;
    }
    return { name: err.name, message: err.message, line };
  }
  return { name: "Error", message: formatValue(err) };
}

function formatTable(data: unknown): string {
  if (typeof data !== "object" || data === null) return formatValue(data);
  const rows = Object.entries(data as Record<string, unknown>);
  const cols = new Set<string>();
  for (const [, v] of rows) if (v && typeof v === "object") Object.keys(v).forEach((k) => cols.add(k));
  const header = ["(index)", ...(cols.size ? cols : ["Values"])];
  const body = rows.map(([k, v]) => [
    k,
    ...(cols.size ? [...cols].map((c) => (v && typeof v === "object" && c in v ? formatValue((v as Record<string, unknown>)[c]) : "")) : [formatValue(v)]),
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...body.map((r) => (r[i] ?? "").length)));
  const line = (cells: string[]) => "│ " + cells.map((c, i) => c.padEnd(widths[i])).join(" │ ") + " │";
  const sep = (l: string, m: string, r: string) => l + widths.map((w) => "─".repeat(w + 2)).join(m) + r;
  return [sep("┌", "┬", "┐"), line(header), sep("├", "┼", "┤"), ...body.map(line), sep("└", "┴", "┘")].join("\n");
}
