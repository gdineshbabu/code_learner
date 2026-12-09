"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, X } from "lucide-react";
import { useStorageStatus } from "@/lib/storage/persist";

/** Surfaces storage problems instead of failing silently. */
export function StorageNotices() {
  const { state, error, recovered, persistent } = useStorageStatus();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const message = recovered ?? (state === "error" ? error : !persistent ? "Browser storage is unavailable; progress will be lost when you close this tab." : null);
  if (!message || dismissed === message) return null;
  return (
    <div role="alert" className="border-b border-warning/30 bg-warning-soft">
      <div className="mx-auto flex max-w-[1600px] items-start gap-3 px-4 py-2 text-sm text-fg-2 sm:px-5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <p className="flex-1">
          {message}{" "}
          <Link href="/settings#data" className="font-medium text-accent underline underline-offset-2">
            Export a backup
          </Link>
        </p>
        <button type="button" aria-label="Dismiss" onClick={() => setDismissed(message)} className="rounded p-0.5 hover:bg-black/5">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
