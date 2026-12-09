import type { PersistStorage, StorageValue } from "zustand/middleware";
import { create } from "zustand";
import { getStorageAdapter } from "./adapters";

/* ------------------------------------------------------------------ */
/* Save status: drives the "Saved / Not saved" indicator.              */
/* ------------------------------------------------------------------ */

export type SaveState = "idle" | "saving" | "saved" | "error";

interface StorageStatus {
  state: SaveState;
  backend: "indexeddb" | "localstorage" | "memory" | "unknown";
  persistent: boolean;
  lastSavedAt?: string;
  error?: string;
  /** Set when stored data could not be parsed and was reset. */
  recovered?: string;
  set: (patch: Partial<Omit<StorageStatus, "set">>) => void;
}

export const useStorageStatus = create<StorageStatus>((set) => ({
  state: "idle",
  backend: "unknown",
  persistent: true,
  set: (patch) => set(patch),
}));

/* ------------------------------------------------------------------ */
/* Safe persist storage for zustand's `persist` middleware.            */
/* ------------------------------------------------------------------ */

/**
 * A PersistStorage that:
 * - uses the best available adapter (IndexedDB → localStorage → memory);
 * - never throws: failures are reported through `useStorageStatus` so the UI
 *   never claims progress was saved when it was not;
 * - backs up and resets unreadable (malformed) data instead of crashing.
 */
export function createSafeStorage<S>(): PersistStorage<S> {
  return {
    async getItem(name) {
      try {
        const adapter = await getStorageAdapter();
        useStorageStatus.getState().set({ backend: adapter.name, persistent: adapter.persistent });
        const raw = await adapter.getItem(name);
        if (raw === null) return null;
        try {
          const parsed = JSON.parse(raw) as StorageValue<S>;
          if (!parsed || typeof parsed !== "object" || !("state" in parsed)) throw new Error("Unexpected shape");
          return parsed;
        } catch {
          const backupKey = `${name}:corrupt:${Date.now()}`;
          await adapter.setItem(backupKey, raw).catch(() => undefined);
          useStorageStatus.getState().set({
            recovered: `Saved data for "${name}" was unreadable and has been reset. A copy was kept under "${backupKey}".`,
          });
          return null;
        }
      } catch (err) {
        useStorageStatus.getState().set({ state: "error", error: `Could not read saved data: ${(err as Error).message}` });
        return null;
      }
    },
    async setItem(name, value) {
      const status = useStorageStatus.getState();
      status.set({ state: "saving" });
      try {
        const adapter = await getStorageAdapter();
        await adapter.setItem(name, JSON.stringify(value));
        useStorageStatus.getState().set({
          state: adapter.persistent ? "saved" : "error",
          lastSavedAt: new Date().toISOString(),
          error: adapter.persistent ? undefined : "Browser storage is unavailable. Progress is kept only until you close this tab.",
        });
      } catch (err) {
        const e = err as Error;
        useStorageStatus.getState().set({
          state: "error",
          error: e.name === "QuotaExceededError" ? "Storage is full. Export a backup and clear old data in Settings." : `Saving failed: ${e.message}`,
        });
      }
    },
    async removeItem(name) {
      try {
        const adapter = await getStorageAdapter();
        await adapter.removeItem(name);
      } catch (err) {
        useStorageStatus.getState().set({ state: "error", error: `Could not remove data: ${(err as Error).message}` });
      }
    },
  };
}
