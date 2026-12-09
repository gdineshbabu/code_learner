"use client";

import { useCallback, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Maximize2, Minimize2, Play, RotateCcw } from "lucide-react";
import { LazyCodeEditor } from "./lazy-editor";
import { OutputPanel } from "./output-panel";
import { CopyButton } from "@/components/code/copy-button";
import { runCode } from "@/lib/code-execution/run-code";
import type { RunResult } from "@/lib/code-execution/types";
import type { RunnableLanguage } from "@/types/content";
import { useSettings } from "@/store/settings";
import { LANGUAGE_LABELS } from "@/lib/highlight";
import { cn } from "@/lib/utils";

interface PlaygroundProps {
  initialCode: string;
  language: RunnableLanguage;
  title?: string;
  expectedOutput?: string;
  /** Extra buttons in the toolbar (e.g. save snippet). */
  actions?: ReactNode;
  minHeight?: string;
  allowFullscreen?: boolean;
  /** Notified on every edit. */
  onCodeChange?: (code: string) => void;
}

/** Editable, runnable code block with console output, reset, copy and full-screen mode. */
export function Playground({ initialCode, language, title, expectedOutput, actions, minHeight, allowFullscreen = true, onCodeChange }: PlaygroundProps) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const fontSize = useSettings((s) => s.editorFontSize);

  const run = useCallback(async () => {
    setRunning(true);
    try {
      setResult(await runCode({ language, code }));
    } finally {
      setRunning(false);
    }
  }, [code, language]);

  const body = (
    <div className={cn("not-prose overflow-hidden rounded-lg border border-code-line bg-code", fullscreen && "flex h-full flex-col rounded-none border-0")}>
      <div className="flex flex-wrap items-center gap-1 border-b border-code-line px-2 py-1.5">
        <span className="mr-auto truncate px-1 font-mono text-[11px] text-[#8c97ab]">{title ?? LANGUAGE_LABELS[language]} · editable</span>
        {actions}
        <CopyButton text={code} />
        <button
          type="button"
          onClick={() => {
            setCode(initialCode);
            onCodeChange?.(initialCode);
            setResult(null);
          }}
          className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-[#8c97ab] hover:bg-white/5 hover:text-white disabled:opacity-40"
          disabled={code === initialCode && !result}
          aria-label="Reset code"
        >
          <RotateCcw className="size-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
        {allowFullscreen && (
          <button type="button" onClick={() => setFullscreen((f) => !f)} className="inline-flex h-6 items-center rounded px-1.5 text-[#8c97ab] hover:bg-white/5 hover:text-white" aria-label={fullscreen ? "Exit full screen" : "Full screen"}>
            {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>
        )}
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={run}
          disabled={running}
          className="ml-1 inline-flex h-6 items-center gap-1 rounded bg-[#5267c9] px-2.5 text-[11px] font-semibold text-white hover:bg-[#6176d6] disabled:opacity-60"
          aria-label="Run code"
          title="Run (⌘/Ctrl + Enter)"
        >
          <Play className="size-3" />
          {running ? "Running" : "Run"}
        </motion.button>
      </div>
      <div className={cn(fullscreen && "min-h-0 flex-1 overflow-auto")}>
        <LazyCodeEditor value={code} onChange={(v) => { setCode(v); onCodeChange?.(v); }} language={language} fontSize={fontSize} onRun={run} minHeight={fullscreen ? "60vh" : minHeight} maxHeight={fullscreen ? "none" : undefined} ariaLabel={`${title ?? "Code"} editor`} />
      </div>
      <OutputPanel result={result} running={running} expectedOutput={expectedOutput} />
    </div>
  );

  if (!fullscreen) return body;
  return (
    <div className="fixed inset-0 z-[70] bg-code p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Full-screen playground" onKeyDown={(e) => e.key === "Escape" && setFullscreen(false)}>
      {body}
    </div>
  );
}
