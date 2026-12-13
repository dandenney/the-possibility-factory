import type { RoundRecord } from "./types.ts";

const DB_NAME = "round-tape-db";
const DB_VERSION = 1;
const STORE_ROUNDS = "rounds";
const STORE_MEDIA = "media";

const memRounds = new Map<string, RoundRecord>();
const memMedia = new Map<string, Blob>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ROUNDS)) {
          db.createObjectStore(STORE_ROUNDS, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_MEDIA)) {
          db.createObjectStore(STORE_MEDIA);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listRounds(): Promise<RoundRecord[]> {
  const db = await openDb();
  if (!db) {
    return [...memRounds.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_ROUNDS, "readonly");
    const req = tx.objectStore(STORE_ROUNDS).getAll();
    req.onsuccess = () => {
      const rows = (req.result as RoundRecord[]) ?? [];
      resolve(rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    };
    req.onerror = () => resolve([]);
  });
}

export async function saveRound(round: RoundRecord): Promise<void> {
  const stamped: RoundRecord = { ...round, updatedAt: new Date().toISOString() };
  memRounds.set(stamped.id, stamped);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_ROUNDS, "readwrite");
    tx.objectStore(STORE_ROUNDS).put(stamped);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function deleteRound(id: string): Promise<void> {
  memRounds.delete(id);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_ROUNDS, "readwrite");
    tx.objectStore(STORE_ROUNDS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function saveMedia(shotId: string, blob: Blob): Promise<void> {
  memMedia.set(shotId, blob);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_MEDIA, "readwrite");
    tx.objectStore(STORE_MEDIA).put(blob, shotId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function getMedia(shotId: string): Promise<Blob | null> {
  const cached = memMedia.get(shotId);
  if (cached) return cached;
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_MEDIA, "readonly");
    const req = tx.objectStore(STORE_MEDIA).get(shotId);
    req.onsuccess = () => {
      const blob = (req.result as Blob | undefined) ?? null;
      if (blob) memMedia.set(shotId, blob);
      resolve(blob);
    };
    req.onerror = () => resolve(null);
  });
}

export async function deleteMedia(shotId: string): Promise<void> {
  memMedia.delete(shotId);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_MEDIA, "readwrite");
    tx.objectStore(STORE_MEDIA).delete(shotId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}
