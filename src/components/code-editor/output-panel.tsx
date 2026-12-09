"use client";

import { AlertCircle, CheckCircle2, Clock, Terminal, XCircle } from "lucide-react";
import type { RunResult } from "@/lib/code-execution/types";
import { cn } from "@/lib/utils";
import { formatValue } from "@/lib/code-execution/format";

const LEVEL_CLASS = {
  log: "text-code-fg",
  info: "text-[#8ccfe0]",
  debug: "text-[#8c97ab]",
  warn: "text-[#e8c07a]",
  error: "text-[#f28b82]",
} as const;

/** Console output, errors, SQL result tables and expected output comparison. */
export function OutputPanel({ result, running, expectedOutput, emptyHint = "Press Run (⌘/Ctrl + Enter) to execute the code." }: { result: RunResult | null; running: boolean; expectedOutput?: string; emptyHint?: string }) {
  const actual = result ? result.logs.map((l) => l.text).join("\n").trim() : "";
  const matches = expectedOutput !== undefined && result && !result.error ? actual === expectedOutput.trim() : null;

  return (
    <div className="border-t border-code-line bg-code text-[12.5px]" aria-live="polite" aria-busy={running}>
      <div className="flex items-center gap-2 border-b border-code-line px-3 py-1.5 text-[11px] text-[#8c97ab]">
        <Terminal className="size-3.5" />
        <span>Output</span>
        {result && !running && (
          <span className="ml-auto inline-flex items-center gap-1">
            <Clock className="size-3" />
            {result.durationMs}ms
          </span>
        )}
      </div>
      <div className="max-h-72 overflow-auto px-3 py-2 font-mono leading-relaxed">
        {running ? (
          <p className="animate-pulse text-[#8c97ab]">Running…</p>
        ) : !result ? (
          <p className="text-[#6b768a]">{emptyHint}</p>
        ) : (
          <>
            {result.logs.length === 0 && !result.error && !result.table && !result.statements?.length && <p className="text-[#6b768a]">(no console output)</p>}
            {result.logs.map((l, i) => (
              <pre key={i} className={cn("whitespace-pre-wrap break-words", LEVEL_CLASS[l.level])}>
                {l.text}
              </pre>
            ))}
            {result.truncated && <p className="text-[#e8c07a]">Output truncated after 1,000 lines.</p>}
            {result.error && (
              <div className="mt-1 flex gap-2 rounded border border-[#f28b82]/30 bg-[#f28b82]/10 px-2 py-1.5 text-[#f6b2ac]">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <pre className="whitespace-pre-wrap">
                  {result.error.name}: {result.error.message}
                  {result.error.line ? `  (line ${result.error.line})` : ""}
                </pre>
              </div>
            )}
            {result.statements && result.statements.length > 0 && !result.table && (
              <p className="text-[#8c97ab]">{result.statements.map((s) => `${s.command} ${s.rowCount}`).join(" · ")}</p>
            )}
            {result.table && <SqlTable table={result.table} />}
          </>
        )}
      </div>
      {expectedOutput !== undefined && result && !running && (
        <div className="border-t border-code-line px-3 py-2 font-mono">
          <p className={cn("mb-1 flex items-center gap-1.5 font-sans text-[11px]", matches ? "text-[#7fd1a6]" : "text-[#8c97ab]")}>
            {matches ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
            {matches ? "Output matches the expected output" : "Expected output"}
          </p>
          {!matches && <pre className="whitespace-pre-wrap text-[#a5d6a7]/80">{expectedOutput}</pre>}
        </div>
      )}
    </div>
  );
}

function SqlTable({ table }: { table: NonNullable<RunResult["table"]> }) {
  return (
    <div className="my-1 overflow-x-auto">
      <table className="min-w-full border-collapse text-left text-[12px]">
        <thead>
          <tr>
            {table.columns.map((c) => (
              <th key={c} className="border border-code-line bg-white/5 px-2 py-1 font-semibold text-code-fg">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className="border border-code-line px-2 py-1 text-code-fg">
                  {cell === null ? <span className="text-[#6b768a]">NULL</span> : cell instanceof Date ? cell.toISOString() : typeof cell === "object" ? formatValue(cell) : String(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[#8c97ab]">
        {table.rowCount} row{table.rowCount === 1 ? "" : "s"}
        {table.rowCount > table.rows.length ? ` (showing first ${table.rows.length})` : ""}
      </p>
    </div>
  );
}
