"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen, Bookmark, Dumbbell, FolderKanban, GraduationCap, LayoutDashboard, Map as MapIcon, Menu, Monitor, Moon,
  Search, Settings, SquareTerminal, Sun, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSettings, type ThemePreference } from "@/store/settings";
import { SaveStatus } from "./save-status";
import { StorageNotices } from "./storage-notices";
import { SearchDialog, useSearchShortcut } from "@/components/search/search-dialog";
import { Kbd } from "@/components/common/ui";
import { useIsClient } from "@/hooks/use-is-client";

export const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/roadmap", label: "Roadmap", icon: MapIcon },
  { href: "/practice", label: "Practice", icon: Dumbbell },
  { href: "/playground", label: "Playground", icon: SquareTerminal },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/bookmarks", label: "Saved", icon: Bookmark },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/courses") return pathname.startsWith("/courses") || pathname.startsWith("/learn");
  return pathname.startsWith(href);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const focusMode = useSettings((s) => s.focusMode);
  const inLesson = pathname.startsWith("/learn/");

  useSearchShortcut(() => setSearchOpen(true));

  // Close the mobile menu after navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      <header
        className={cn(
          "sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur supports-[backdrop-filter]:bg-surface/75",
          focusMode && inLesson && "hidden lg:block lg:opacity-0 lg:transition-opacity lg:hover:opacity-100 lg:focus-within:opacity-100",
        )}
      >
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-3 sm:px-5">
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-lg text-fg-2 hover:bg-surface-2 lg:hidden"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
            aria-expanded={menuOpen}
          >
            <Menu className="size-5" />
          </button>
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-fg">
            <span className="inline-flex size-7 items-center justify-center rounded-lg bg-accent text-accent-fg">
              <GraduationCap className="size-4" aria-hidden />
            </span>
            <span className="hidden text-[15px] sm:inline">Code Learner</span>
          </Link>

          <nav aria-label="Primary" className="ml-4 hidden items-center gap-0.5 lg:flex">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                    active ? "bg-accent-soft text-accent" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <SaveStatus />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface-2/60 px-2.5 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg sm:w-56"
              aria-label="Search courses, lessons and exercises"
            >
              <Search className="size-4" />
              <span className="hidden flex-1 text-left sm:inline">Search…</span>
              <span className="hidden sm:inline">
                <Kbd>⌘K</Kbd>
              </span>
            </button>
            <ThemeToggle />
            <Link
              href="/settings"
              aria-label="Settings"
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-lg text-fg-2 hover:bg-surface-2 hover:text-fg",
                pathname.startsWith("/settings") && "bg-accent-soft text-accent",
              )}
            >
              <Settings className="size-[18px]" />
            </Link>
          </div>
        </div>
      </header>

      <StorageNotices />

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-50 bg-black/30 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              aria-hidden
            />
            <motion.nav
              aria-label="Primary"
              className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-line bg-surface p-3 lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.2 }}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="font-semibold text-fg">Code Learner</span>
                <button type="button" onClick={() => setMenuOpen(false)} className="inline-flex size-9 items-center justify-center rounded-lg hover:bg-surface-2" aria-label="Close navigation">
                  <X className="size-5" />
                </button>
              </div>
              {[...NAV_ITEMS, { href: "/settings", label: "Settings", icon: Settings }].map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium", active ? "bg-accent-soft text-accent" : "text-fg-2 hover:bg-surface-2")}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      <main id="main" className="flex-1">
        {children}
      </main>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

function ThemeToggle() {
  const stored = useSettings((s) => s.theme);
  const theme = useIsClient() ? stored : "system";
  const setTheme = useSettings((s) => s.setTheme);
  const order: ThemePreference[] = ["light", "dark", "system"];
  const next = order[(order.indexOf(theme) + 1) % order.length];
  const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="inline-flex size-9 items-center justify-center rounded-lg text-fg-2 hover:bg-surface-2 hover:text-fg"
      aria-label={`Theme: ${theme}. Switch to ${next}`}
      title={`Theme: ${theme}`}
    >
      <Icon className="size-[18px]" />
    </button>
  );
}
