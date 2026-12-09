"use client";

import type { RunResult, TestSpec } from "./types";

const SQL_TIMEOUT_MS = 15_000;

let worker: Worker | null = null;
let nextId = 1;
const waiting = new Map<number, (r: RunResult) => void>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./sql.worker.ts", import.meta.url), { type: "module", name: "sql-sandbox" });
  worker.onmessage = (e: MessageEvent<{ id?: number; result?: RunResult; type?: string; message?: string }>) => {
    if (e.data.type === "init-error") {
      for (const [id, resolve] of waiting) {
        resolve({ logs: [], error: { name: "SandboxError", message: `Could not start PostgreSQL: ${e.data.message}` }, durationMs: 0 });
        waiting.delete(id);
      }
      resetWorker();
      return;
    }
    if (e.data.id !== undefined && e.data.result) {
      waiting.get(e.data.id)?.(e.data.result);
      waiting.delete(e.data.id);
    }
  };
  worker.onerror = (e) => {
    e.preventDefault();
    for (const [id, resolve] of waiting) {
      resolve({ logs: [], error: { name: "SandboxError", message: e.message || "The SQL engine crashed." }, durationMs: 0 });
      waiting.delete(id);
    }
    resetWorker();
  };
  return worker;
}

function resetWorker() {
  worker?.terminate();
  worker = null;
}

/** Start loading the PostgreSQL engine early (it takes ~1s). */
export function preloadSql() {
  if (typeof Worker !== "undefined") getWorker();
}

export function runSql(sql: string, tests?: TestSpec[]): Promise<RunResult> {
  if (typeof Worker === "undefined") {
    return Promise.resolve({ logs: [], error: { name: "SandboxError", message: "Web Workers are unavailable in this browser." }, durationMs: 0 });
  }
  const id = nextId++;
  const w = getWorker();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (!waiting.has(id)) return;
      waiting.delete(id);
      // A runaway query blocks the worker: kill it, the next run starts fresh.
      resetWorker();
      resolve({ logs: [], error: { name: "TimeoutError", message: `Query cancelled after ${SQL_TIMEOUT_MS / 1000}s.` }, durationMs: SQL_TIMEOUT_MS, timedOut: true });
    }, SQL_TIMEOUT_MS);
    waiting.set(id, (r) => {
      clearTimeout(timer);
      resolve(r);
    });
    w.postMessage({ id, sql, tests });
  });
}
