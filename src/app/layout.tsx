import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { getCatalog } from "@/lib/content/catalog";
import { CatalogProvider } from "@/components/layout/catalog-provider";
import { AppShell } from "@/components/layout/app-shell";
import { MotionPreferences, ThemeSync } from "@/components/layout/theme-sync";
import { THEME_INIT_SCRIPT } from "@/store/settings";

export const metadata: Metadata = {
  title: { default: "Code Learner", template: "%s · Code Learner" },
  description: "A personal, offline, interactive technical university: from JavaScript fundamentals to system design and AI engineering.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0f131b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const catalog = getCatalog();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before first paint to avoid a flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <CatalogProvider catalog={catalog}>
          <MotionPreferences>
            <ThemeSync />
            <AppShell>{children}</AppShell>
          </MotionPreferences>
        </CatalogProvider>
      </body>
    </html>
  );
}
