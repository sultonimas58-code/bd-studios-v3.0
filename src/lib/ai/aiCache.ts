import type { AiLayerKind } from "./aiLayers";

const DB_NAME = "reframe-session";
const STORE_NAME = "aiCache";
const DB_VERSION = 2;
export const AI_CACHE_MAX_BYTES = 256 * 1024 * 1024;

export interface AiCacheEntry {
  key: string;
  kind: AiLayerKind;
  createdAt: number;
  lastUsedAt: number;
  size: number;
  /** Analysis artifacts only: JSON, masks, keypoints, timestamps, or thumbnails. */
  data: string | ArrayBuffer;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB tidak tersedia."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
        store.createIndex("lastUsedAt", "lastUsedAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Gagal membuka cache AI."));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Gagal menulis cache AI."));
    tx.onabort = () => reject(tx.error ?? new Error("Cache AI dibatalkan."));
  });
}

export async function makeAiCacheKey(sourceFingerprint: string, kind: AiLayerKind, params: unknown): Promise<string> {
  const input = `${sourceFingerprint}|${kind}|${JSON.stringify(params)}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
    return `${kind}-${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  }
  return `${kind}-${encodeURIComponent(input).slice(0, 180)}`;
}

export async function readAiCache(key: string): Promise<AiCacheEntry | null> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const request = tx.objectStore(STORE_NAME).get(key);
    const entry = await new Promise<AiCacheEntry | null>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
    if (entry) {
      entry.lastUsedAt = Date.now();
      tx.objectStore(STORE_NAME).put(entry);
    }
    await transactionDone(tx);
    db.close();
    return entry;
  } catch {
    return null;
  }
}

export async function writeAiCache(entry: Omit<AiCacheEntry, "createdAt" | "lastUsedAt">): Promise<boolean> {
  if (entry.size > AI_CACHE_MAX_BYTES) return false;
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const now = Date.now();
    tx.objectStore(STORE_NAME).put({ ...entry, createdAt: now, lastUsedAt: now });
    await transactionDone(tx);
    db.close();
    await trimAiCache();
    return true;
  } catch {
    return false;
  }
}

export async function clearAiCache(): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    await transactionDone(tx);
    db.close();
  } catch {
    // Cache is optional; a full or unavailable storage must not break editing.
  }
}

async function trimAiCache(): Promise<void> {
  try {
    const db = await openDatabase();
    const readTx = db.transaction(STORE_NAME, "readonly");
    const entries = await new Promise<AiCacheEntry[]>((resolve, reject) => {
      const request = readTx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error);
    });
    const total = entries.reduce((sum, entry) => sum + entry.size, 0);
    if (total <= AI_CACHE_MAX_BYTES) {
      db.close();
      return;
    }
    entries.sort((a, b) => a.lastUsedAt - b.lastUsedAt);
    const tx = db.transaction(STORE_NAME, "readwrite");
    let remaining = total;
    for (const entry of entries) {
      if (remaining <= AI_CACHE_MAX_BYTES) break;
      tx.objectStore(STORE_NAME).delete(entry.key);
      remaining -= entry.size;
    }
    await transactionDone(tx);
    db.close();
  } catch {
    // LRU cleanup is best-effort.
  }
}
