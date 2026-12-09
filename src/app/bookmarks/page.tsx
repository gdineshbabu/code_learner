import type { Metadata } from "next";
import { PageHeader } from "@/components/common/ui";
import { SavedLibrary } from "@/components/saved/saved-library";

export const metadata: Metadata = { title: "Saved", description: "Bookmarked lessons, saved code snippets, notes and your revision list." };

export default function BookmarksPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader title="Saved" description="Everything you have bookmarked, saved or written. Stored only in this browser; export a backup from Settings." />
      <SavedLibrary />
    </div>
  );
}
