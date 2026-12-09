import {
  Atom, Binary, Boxes, Braces, Brain, Cloud, Code, Container, Database, FileCode, FileType, GitBranch,
  GraduationCap, Infinity as InfinityIcon, Layers, Network, Palette, Route, Server, Share2, Ship, Table,
  Terminal, Workflow, Zap, type LucideIcon,
} from "lucide-react";
import type { CourseIconName } from "@/types/content";
import { cn } from "@/lib/utils";

const ICONS: Record<CourseIconName, LucideIcon> = {
  braces: Braces,
  "file-type": FileType,
  "file-code": FileCode,
  palette: Palette,
  atom: Atom,
  layers: Layers,
  server: Server,
  route: Route,
  boxes: Boxes,
  network: Network,
  "share-2": Share2,
  database: Database,
  table: Table,
  zap: Zap,
  "git-branch": GitBranch,
  binary: Binary,
  workflow: Workflow,
  cloud: Cloud,
  container: Container,
  ship: Ship,
  infinity: InfinityIcon,
  terminal: Terminal,
  brain: Brain,
  code: Code,
  "graduation-cap": GraduationCap,
};

export function CourseIcon({ name, className }: { name: CourseIconName; className?: string }) {
  const Icon = ICONS[name] ?? Code;
  return <Icon className={cn("size-4", className)} aria-hidden />;
}

/** Icon inside a soft tile, used on cards and headers. */
export function CourseIconTile({ name, size = "md", className }: { name: CourseIconName; size?: "sm" | "md" | "lg"; className?: string }) {
  const box = size === "sm" ? "size-7 rounded-md" : size === "lg" ? "size-12 rounded-xl" : "size-9 rounded-lg";
  const icon = size === "sm" ? "size-3.5" : size === "lg" ? "size-6" : "size-[18px]";
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center border border-accent/15 bg-accent-soft text-accent", box, className)}>
      <CourseIcon name={name} className={icon} />
    </span>
  );
}
