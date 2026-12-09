"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button, buttonClass } from "@/components/common/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <AlertTriangle className="size-10 text-danger" aria-hidden />
      <h1 className="mt-4 text-2xl font-semibold text-fg">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">This part of the page failed to render. Your saved progress is not affected.</p>
      {error.message && <pre className="mt-4 max-w-full overflow-auto rounded-lg border border-line bg-surface-2 px-3 py-2 text-left text-xs text-fg-2">{error.message}</pre>}
      <div className="mt-6 flex gap-2">
        <Button variant="primary" onClick={reset}>Try again</Button>
        <Link href="/" className={buttonClass("secondary")}>Go to dashboard</Link>
      </div>
    </div>
  );
}
