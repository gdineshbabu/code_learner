"use client";

import dynamic from "next/dynamic";
import type { CodeEditorProps } from "./editor";

/** Code-split CodeMirror; shows a plain code preview while it loads. */
export const LazyCodeEditor = dynamic<CodeEditorProps>(() => import("./editor"), {
  ssr: false,
  loading: () => <div className="h-[120px] animate-pulse bg-code" aria-label="Loading editor" />,
});
