import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClass } from "@/components/common/ui";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <Compass className="size-10 text-muted" aria-hidden />
      <h1 className="mt-4 text-2xl font-semibold text-fg">Page not found</h1>
      <p className="mt-2 text-sm text-muted">This page doesn’t exist, or the lesson was renamed. Try search (⌘K) or head back to your courses.</p>
      <div className="mt-6 flex gap-2">
        <Link href="/" className={buttonClass("primary")}>Dashboard</Link>
        <Link href="/courses" className={buttonClass("secondary")}>Browse courses</Link>
      </div>
    </div>
  );
}
