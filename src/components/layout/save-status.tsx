"use client";

import { AlertTriangle, Check, CloudOff, LoaderCircle } from "lucide-react";
import { useStorageStatus } from "@/lib/storage/persist";
import { cn } from "@/lib/utils";

/** Honest indicator of whether progress actually reached storage. */
export function SaveStatus({ className }: { className?: string }) {
  const { state, error, persistent, backend } = useStorageStatus();
  if (state === "idle") return null;

  let icon = <Check className="size-3.5" />;
  let label = "Saved";
  let tone = "text-muted";
  if (state === "saving") {
    icon = <LoaderCircle className="size-3.5 animate-spin" />;
    label = "Saving";
  } else if (state === "error") {
    icon = persistent ? <AlertTriangle className="size-3.5" /> : <CloudOff className="size-3.5" />;
    label = persistent ? "Not saved" : "Not persistent";
    tone = "text-danger";
  }
  return (
    <span
      className={cn("hidden items-center gap-1 text-xs sm:inline-flex", tone, className)}
      title={error ?? `Progress saved locally (${backend === "indexeddb" ? "IndexedDB" : backend === "localstorage" ? "localStorage" : backend})`}
      role="status"
      aria-live="polite"
    >
      {icon}
      {label}
    </span>
  );
}
