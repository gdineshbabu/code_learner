export type SearchKind = "course" | "module" | "lesson" | "topic" | "example" | "exercise" | "project" | "bookmark";

export interface SearchEntry {
  id: string;
  kind: SearchKind;
  title: string;
  /** Context line, e.g. "JavaScript › Closures". */
  context: string;
  href: string;
  /** Extra searchable text (lower weight). */
  text?: string;
}
