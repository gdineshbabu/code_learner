"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Focus, ListTree, PanelLeft, X } from "lucide-react";
import { useSettings } from "@/store/settings";
import { useIsClient } from "@/hooks/use-is-client";
import { CourseSidebar } from "./course-sidebar";
import { cn } from "@/lib/utils";

/**
 * Three-column learning layout: course navigation | content | lesson rail.
 * On smaller screens both sidebars become accessible drawers.
 * Focus mode hides both sidebars (toggle with F).
 */
export function LessonShell({ courseSlug, currentKey, rail, children }: { courseSlug: string; currentKey?: string; rail: (close: () => void) => ReactNode; children: ReactNode }) {
  const [drawer, setDrawer] = useState<"nav" | "rail" | null>(null);
  const storedFocus = useSettings((s) => s.focusMode);
  const setFocusMode = useSettings((s) => s.setFocusMode);
  const focus = useIsClient() && storedFocus;
  const pathname = usePathname();

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawer(null);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable || t.closest(".cm-editor"));
      if (e.key === "Escape") setDrawer(null);
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "f") setFocusMode(!useSettings.getState().focusMode);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setFocusMode]);

  const close = () => setDrawer(null);

  return (
    <div className={cn("mx-auto grid max-w-[1600px]", focus ? "grid-cols-1" : "lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)_280px]")}>
      {!focus && (
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] border-r border-line bg-surface/50 lg:block" aria-label="Course navigation">
          <CourseSidebar courseSlug={courseSlug} currentKey={currentKey} />
        </aside>
      )}

      <div className="min-w-0">
        {/* Mobile / tablet toolbar */}
        <div className={cn("sticky top-14 z-30 flex items-center gap-2 border-b border-line bg-surface/90 px-4 py-2 backdrop-blur", focus ? "" : "xl:hidden")}>
          <button type="button" onClick={() => setDrawer("nav")} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium text-fg-2 hover:bg-surface-2", !focus && "lg:hidden")} aria-label="Open course navigation">
            <PanelLeft className="size-3.5" />
            Lessons
          </button>
          <button type="button" onClick={() => setDrawer("rail")} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium text-fg-2 hover:bg-surface-2" aria-label="Open lesson tools">
            <ListTree className="size-3.5" />
            Contents & notes
          </button>
          {focus && (
            <button type="button" onClick={() => setFocusMode(false)} className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md bg-accent-soft px-2.5 text-xs font-medium text-accent">
              <Focus className="size-3.5" />
              Exit focus mode
            </button>
          )}
        </div>
        <div className={cn("px-4 py-8 sm:px-8", focus && "mx-auto max-w-3xl")}>{children}</div>
      </div>

      {!focus && (
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] overflow-y-auto border-l border-line xl:block" aria-label="Lesson tools">
          {rail(close)}
        </aside>
      )}

      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} aria-hidden />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={drawer === "nav" ? "Course navigation" : "Lesson tools"}
              className={cn("fixed inset-y-0 z-50 flex w-80 max-w-[88vw] flex-col border-line bg-surface", drawer === "nav" ? "left-0 border-r" : "right-0 border-l")}
              initial={{ x: drawer === "nav" ? "-100%" : "100%" }}
              animate={{ x: 0 }}
              exit={{ x: drawer === "nav" ? "-100%" : "100%" }}
              transition={{ type: "tween", duration: 0.2 }}
            >
              <div className="flex justify-end p-2">
                <button type="button" onClick={close} className="rounded-md p-1.5 hover:bg-surface-2" aria-label="Close">
                  <X className="size-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">{drawer === "nav" ? <CourseSidebar courseSlug={courseSlug} currentKey={currentKey} onNavigate={close} /> : rail(close)}</div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
