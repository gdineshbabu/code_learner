"use client";

import type { RunRequest, RunResult } from "./types";

const DEFAULT_TIMEOUT = 4000;

/**
 * Run learner code in an isolated worker.
 * JS/TS: a new hardened worker per run, terminated afterwards. A hard
 * deadline kills the worker even if learner code blocks it (`while(true){}`).
 * SQL: a long-lived PGlite worker (see run-sql.ts).
 */
export async function runCode(req: RunRequest): Promise<RunResult> {
  if (req.language === "sql") {
    const { runSql } = await import("./run-sql");
    return runSql(req.code, req.tests);
  }
  if (typeof Worker === "undefined") {
    return { logs: [], error: { name: "SandboxError", message: "Web Workers are not available in this browser, so code cannot be executed safely." }, durationMs: 0 };
  }

  const timeoutMs = req.timeoutMs ?? DEFAULT_TIMEOUT;
  const started = performance.now();
  let worker: Worker;
  try {
    worker = new Worker(new URL("./sandbox.worker.ts", import.meta.url), { type: "module", name: "code-sandbox" });
  } catch (err) {
    return { logs: [], error: { name: "SandboxError", message: `Could not start the sandbox: ${(err as Error).message}` }, durationMs: 0 };
  }

  return new Promise<RunResult>((resolve) => {
    let settled = false;
    const finish = (result: RunResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      worker.terminate();
      resolve(result);
    };

    const deadline = setTimeout(() => {
      finish({
        logs: [],
        error: {
          name: "TimeoutError",
          message: `Execution was stopped after ${(timeoutMs / 1000).toFixed(0)}s. This usually means an infinite loop or a synchronous task that never finishes.`,
        },
        tests: req.tests?.map((t) => ({ description: t.description, passed: false, expected: "", actual: "—", error: "Timed out", hidden: t.hidden })),
        durationMs: Math.round(performance.now() - started),
        timedOut: true,
      });
    }, timeoutMs + 1500);

    worker.onmessage = (e: MessageEvent<{ type: string; result?: RunResult }>) => {
      if (e.data?.type === "ready") {
        worker.postMessage({ ...req, timeoutMs });
      } else if (e.data?.type === "result" && e.data.result) {
        finish(e.data.result);
      }
    };
    worker.onerror = (e) => {
      e.preventDefault();
      finish({ logs: [], error: { name: "SandboxError", message: e.message || "The sandbox crashed." }, durationMs: Math.round(performance.now() - started) });
    };
  });
}
