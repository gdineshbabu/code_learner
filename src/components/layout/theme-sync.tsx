"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { useSettings } from "@/store/settings";

/** Keeps the `dark` class in sync with the theme preference and the OS. */
export function ThemeSync() {
  const theme = useSettings((s) => s.theme);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  return null;
}

/** Applies the reduced-motion preference to every Motion animation. */
export function MotionPreferences({ children }: { children: React.ReactNode }) {
  const pref = useSettings((s) => s.reduceMotion);
  return <MotionConfig reducedMotion={pref === "on" ? "always" : pref === "off" ? "never" : "user"}>{children}</MotionConfig>;
}
