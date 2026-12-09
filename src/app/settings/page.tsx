import type { Metadata } from "next";
import { PageHeader } from "@/components/common/ui";
import { SettingsPanel } from "@/components/settings/settings-panel";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <PageHeader title="Settings" description="Personalise the app and manage your locally stored data." />
      <SettingsPanel />
    </div>
  );
}
