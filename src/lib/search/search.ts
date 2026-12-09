import type { SearchEntry, SearchKind } from "./types";

const KIND_WEIGHT: Record<SearchKind, number> = { course: 6, module: 4, lesson: 5, topic: 3, example: 2, exercise: 2.5, project: 3, bookmark: 3.5 };

const normalise = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/**
 * Local, dependency-free search. Every query token must match the title,
 * context or text. Title matches (especially word-prefix matches) rank higher.
 */
export function searchEntries(entries: SearchEntry[], query: string, kinds?: Set<SearchKind>, limit = 40): SearchEntry[] {
  const tokens = normalise(query).split(/[\s/.,:]+/).filter(Boolean);
  if (!tokens.length) return [];
  const scored: { e: SearchEntry; score: number }[] = [];
  for (const e of entries) {
    if (kinds && kinds.size && !kinds.has(e.kind)) continue;
    const title = normalise(e.title);
    const rest = normalise(`${e.context} ${e.text ?? ""}`);
    let score = 0;
    let ok = true;
    for (const t of tokens) {
      const ti = title.indexOf(t);
      if (ti !== -1) {
        score += ti === 0 ? 10 : /[\s\-(]/.test(title[ti - 1]) ? 7 : 4;
      } else if (rest.includes(t)) {
        score += 1.5;
      } else {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (title === tokens.join(" ")) score += 15;
    score *= KIND_WEIGHT[e.kind];
    score -= title.length / 200;
    scored.push({ e, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.e);
}
