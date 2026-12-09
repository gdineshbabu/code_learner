"use client";

import { useEffect, useState } from "react";
import type { PracticeData } from "./types";

const cache = new Map<string, Promise<PracticeData>>();

function load(course: string): Promise<PracticeData> {
  let p = cache.get(course);
  if (!p) {
    p = fetch(`/practice-data/${course}`).then((r) => {
      if (!r.ok) throw new Error(`Could not load practice data (${r.status})`);
      return r.json() as Promise<PracticeData>;
    });
    p.catch(() => cache.delete(course));
    cache.set(course, p);
  }
  return p;
}

/** Loads (and caches) practice banks for the given courses. */
export function usePracticeData(courses: string[]) {
  const key = [...courses].sort().join(",");
  const [state, setState] = useState<{ key: string; data: PracticeData[]; error?: string } | null>(null);

  useEffect(() => {
    let alive = true;
    const list = key ? key.split(",") : [];
    Promise.all(list.map(load))
      .then((data) => alive && setState({ key, data }))
      .catch((e: Error) => alive && setState({ key, data: [], error: e.message }));
    return () => {
      alive = false;
    };
  }, [key]);

  const ready = state?.key === key;
  return { loading: !ready, data: ready ? state.data : [], error: ready ? state.error : undefined };
}
