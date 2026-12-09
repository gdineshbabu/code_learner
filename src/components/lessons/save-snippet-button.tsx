"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { useLearning } from "@/store/learning";

/** Saves a code example to the learner's library (Saved page). */
export function SaveSnippetButton({ id, lessonKey, lessonTitle, title, code, language }: { id: string; lessonKey: string; lessonTitle: string; title: string; code: string; language: string }) {
  const saved = useLearning((s) => s.bookmarks.some((b) => b.id === id));
  const toggle = useLearning((s) => s.toggleBookmark);
  return (
    <button
      type="button"
      onClick={() => toggle({ id, kind: "code", lessonKey, lessonTitle, title, code, language })}
      className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-[#8c97ab] hover:bg-white/5 hover:text-white"
      aria-pressed={saved}
      aria-label={saved ? "Remove snippet from saved" : "Save snippet"}
    >
      {saved ? <BookmarkCheck className="size-3.5 text-[#a8b4f0]" /> : <Bookmark className="size-3.5" />}
      <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
    </button>
  );
}
