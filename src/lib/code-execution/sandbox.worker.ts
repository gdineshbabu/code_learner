/// <reference lib="webworker" />
/**
 * Dedicated Web Worker that executes learner JavaScript/TypeScript.
 *
 * Isolation model:
 *  - Runs off the main thread with no DOM, no access to application state,
 *    React, or the app's storage. A fresh worker is created for every run and
 *    terminated afterwards (or forcibly on timeout, e.g. infinite loops).
 *  - Network, storage and sub-worker APIs are removed from the worker global
 *    scope and its prototype chain *before* learner code runs, so they cannot
 *    be recovered via prototypes.
 *
 * Limitations (documented in Settings → Sandbox):
 *  - No DOM/browser UI APIs; DOM lessons show code with expected output.
 *  - No imports, network or storage.
 *  - Code runs with the worker's privileges; it could post forged messages
 *    to the page (e.g. fake a passing test). That only affects the learner's
 *    own local progress.
 */
import { executeJavaScript } from "./runtime";
import { prepareCode } from "./transpile";
import type { RunRequest, RunResult } from "./types";

const BLOCKED = [
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "WebTransport",
  "EventSource",
  "importScripts",
  "indexedDB",
  "caches",
  "Worker",
  "SharedWorker",
  "BroadcastChannel",
  "Request",
  "Response",
  "Headers",
  "FileReaderSync",
  "storage",
];

function harden() {
  const scope = self as unknown as Record<string, unknown>;
  let proto: object | null = scope;
  while (proto && proto !== Object.prototype) {
    for (const name of BLOCKED) {
      try {
        if (Object.prototype.hasOwnProperty.call(proto, name)) {
          delete (proto as Record<string, unknown>)[name];
        }
      } catch {
        /* non-configurable: shadow it below */
      }
    }
    proto = Object.getPrototypeOf(proto);
  }
  for (const name of BLOCKED) {
    try {
      Object.defineProperty(scope, name, { value: undefined, configurable: false, writable: false });
    } catch {
      /* ignore */
    }
  }
  try {
    const nav = (self as unknown as { navigator?: Record<string, unknown> }).navigator;
    if (nav) {
      for (const key of ["sendBeacon", "serviceWorker", "storage", "locks"]) {
        try {
          Object.defineProperty(nav, key, { value: undefined, configurable: false });
        } catch {
          /* ignore */
        }
      }
    }
  } catch {
    /* ignore */
  }
}

const post = self.postMessage.bind(self);
let hardened = false;

self.onmessage = async (event: MessageEvent<RunRequest>) => {
  const req = event.data;
  if (!req || (req.language !== "javascript" && req.language !== "typescript")) return;
  if (!hardened) {
    harden();
    hardened = true;
  }
  const prepared = prepareCode(req.language, req.code);
  if (prepared.error) {
    const result: RunResult = {
      logs: [],
      error: prepared.error,
      tests: req.tests?.map((t) => ({ description: t.description, passed: false, expected: "", actual: "—", error: prepared.error!.message, hidden: t.hidden })),
      durationMs: 0,
    };
    post({ type: "result", result });
    return;
  }

  const onRejection = (e: PromiseRejectionEvent) => {
    e.preventDefault();
    const reason = e.reason instanceof Error ? `${e.reason.name}: ${e.reason.message}` : String(e.reason);
    unhandled.push(reason);
  };
  const unhandled: string[] = [];
  self.addEventListener("unhandledrejection", onRejection);

  const result = await executeJavaScript(prepared.code, req.tests ?? [], { timeoutMs: req.timeoutMs });
  for (const reason of unhandled) {
    result.logs.push({ level: "error", text: `Uncaught (in promise) ${reason}`, t: result.durationMs });
  }
  self.removeEventListener("unhandledrejection", onRejection);
  post({ type: "result", result });
};

post({ type: "ready" });
