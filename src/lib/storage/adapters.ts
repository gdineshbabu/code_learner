/**
 * Storage adapters. The app talks to `StorageAdapter`, never to a concrete
 * browser API, so persistence can later move to a backend by adding an
 * `HttpAdapter` with the same interface.
 */
export interface StorageAdapter {
  readonly name: "indexeddb" | "localstorage" | "memory";
  /** False when data will not survive a reload (memory fallback). */
  readonly persistent: boolean;
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly name = "localstorage" as const;
  readonly persistent = true;
  async getItem(key: string) {
    return window.localStorage.getItem(key);
  }
  async setItem(key: string, value: string) {
    window.localStorage.setItem(key, value); // throws QuotaExceededError when full
  }
  async removeItem(key: string) {
    window.localStorage.removeItem(key);
  }
  static isAvailable(): boolean {
    try {
      const probe = "__cl_probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return true;
    } catch {
      return false;
    }
  }
}

const DB_NAME = "code-learner";
const STORE = "kv";

export class IndexedDBAdapter implements StorageAdapter {
  readonly name = "indexeddb" as const;
  readonly persistent = true;
  private dbPromise: Promise<IDBDatabase>;

  constructor() {
    this.dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
      req.onblocked = () => reject(new Error("IndexedDB is blocked by another tab"));
    });
  }

  private async tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.dbPromise;
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));
      let result: T;
      request.onsuccess = () => {
        result = request.result;
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? request.error ?? new Error("IndexedDB transaction failed"));
      transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
    });
  }

  async getItem(key: string) {
    const value = await this.tx<unknown>("readonly", (s) => s.get(key));
    return typeof value === "string" ? value : null;
  }
  async setItem(key: string, value: string) {
    await this.tx("readwrite", (s) => s.put(value, key));
  }
  async removeItem(key: string) {
    await this.tx("readwrite", (s) => s.delete(key));
  }

  /** Resolves true if a database can actually be opened (fails in some private modes). */
  async ready(): Promise<boolean> {
    try {
      await this.dbPromise;
      return true;
    } catch {
      return false;
    }
  }
}

export class MemoryAdapter implements StorageAdapter {
  readonly name = "memory" as const;
  readonly persistent = false;
  private map = new Map<string, string>();
  async getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  async removeItem(key: string) {
    this.map.delete(key);
  }
}

let adapterPromise: Promise<StorageAdapter> | null = null;

/** Picks the best available adapter once per page load: IndexedDB → localStorage → memory. */
export function getStorageAdapter(): Promise<StorageAdapter> {
  if (adapterPromise) return adapterPromise;
  adapterPromise = (async () => {
    if (typeof window === "undefined") return new MemoryAdapter();
    if (typeof indexedDB !== "undefined") {
      try {
        const idb = new IndexedDBAdapter();
        if (await idb.ready()) return idb;
      } catch {
        /* fall through */
      }
    }
    if (LocalStorageAdapter.isAvailable()) return new LocalStorageAdapter();
    return new MemoryAdapter();
  })();
  return adapterPromise;
}
