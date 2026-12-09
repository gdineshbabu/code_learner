"use client";

import { Component, lazy, Suspense, useEffect, useRef, useState, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import type { VisualizationId } from "@/types/content";
import { VISUALIZATIONS } from "./registry";

/** One lazy component per visualisation, created once at module load. `lazy` does not fetch the chunk until first render. */
const LAZY = Object.fromEntries(
  (Object.keys(VISUALIZATIONS) as VisualizationId[]).map((id) => [id, lazy(VISUALIZATIONS[id])]),
) as Partial<Record<VisualizationId, LazyExoticComponent<ComponentType>>>;

class VizErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <p className="font-medium text-fg">This visualisation failed to load.</p>
            <p className="text-fg-2">{this.state.error.message}. The rest of the lesson still works; try reloading the page.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Loads a visualisation only when it scrolls near the viewport. */
export function VisualizationHost({ id }: { id: VisualizationId }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const Viz = LAZY[id] ?? null;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const t = setTimeout(() => setVisible(true), 0);
      return () => clearTimeout(t);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const fallback = <div className="h-72 animate-pulse rounded-xl border border-line bg-surface-2" aria-label="Loading visualisation" />;

  return (
    <div ref={ref}>
      {!Viz ? (
        <p className="text-sm text-danger">Unknown visualisation “{id}”.</p>
      ) : visible ? (
        <VizErrorBoundary>
          <Suspense fallback={fallback}>
            <Viz />
          </Suspense>
        </VizErrorBoundary>
      ) : (
        fallback
      )}
    </div>
  );
}
