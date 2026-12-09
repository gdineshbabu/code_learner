import type { Metadata } from "next";
import { PageHeader } from "@/components/common/ui";
import { PracticeHub } from "@/components/practice/practice-hub";

export const metadata: Metadata = { title: "Practice", description: "Flashcards, mixed quizzes, coding exercises and revision mode." };

export default function PracticePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <PageHeader title="Practice" description="Strengthen what you’ve learned. Results are saved to your progress and feed your daily goals." />
      <PracticeHub />
    </div>
  );
}
