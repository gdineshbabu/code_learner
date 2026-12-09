import type { Metadata } from "next";
import { PageHeader } from "@/components/common/ui";
import { PlaygroundPage } from "@/components/playground/playground-page";

export const metadata: Metadata = { title: "Playground", description: "Run JavaScript, TypeScript and SQL in a sandbox, fully offline." };

export default function Page() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PageHeader title="Playground" description="Experiment freely. JavaScript and TypeScript run in an isolated worker; SQL runs on an in-browser PostgreSQL with a sample shop database." />
      <PlaygroundPage />
    </div>
  );
}
