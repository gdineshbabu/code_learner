/// <reference lib="webworker" />
/**
 * Long-lived worker hosting PGlite (PostgreSQL compiled to WebAssembly).
 * The database lives in memory only and is re-seeded before every query,
 * so learner SQL cannot affect anything outside this worker.
 */
import { PGlite } from "@electric-sql/pglite";
import { executeSql } from "./sql-engine";
import type { TestSpec } from "./types";

let dbPromise: Promise<PGlite> | null = null;
const getDb = () => (dbPromise ??= PGlite.create());

self.onmessage = async (event: MessageEvent<{ id: number; sql: string; tests?: TestSpec[] }>) => {
  const { id, sql, tests } = event.data;
  try {
    const db = await getDb();
    const result = await executeSql(db, sql, tests);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, result: { logs: [], error: { name: "SandboxError", message: `PostgreSQL engine failed: ${(err as Error).message}` }, durationMs: 0 } });
  }
};

// Warm up the engine as soon as the worker starts.
getDb().then(
  () => self.postMessage({ type: "ready" }),
  (err: Error) => self.postMessage({ type: "init-error", message: err.message }),
);
