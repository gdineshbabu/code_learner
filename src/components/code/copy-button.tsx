"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({ text, className, label = "Copy code" }: { text: string; className?: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1600);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}
      title={state === "failed" ? "Clipboard unavailable" : label}
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-[#8c97ab] transition-colors hover:bg-white/5 hover:text-white",
        className,
      )}
    >
      {state === "copied" ? <Check className="size-3.5 text-[#7fd1a6]" /> : <Copy className="size-3.5" />}
      <span className="hidden sm:inline">{state === "copied" ? "Copied" : state === "failed" ? "Failed" : "Copy"}</span>
    </button>
  );
}
