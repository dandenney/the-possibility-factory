import type { GpsFix, RoundRecord } from "./types.ts";

// Keep the original database and object stores, including old voice recordings.
let connection: Promise<IDBDatabase> | undefined;
function openDb(): Promise<IDBDatabase> {
  return (connection ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("round-tape-db", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("rounds", { keyPath: "id" });
      db.createObjectStore("media");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function read<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listRounds(): Promise<RoundRecord[]> {
  const db = await openDb();
  const rounds: RoundRecord[] = await read(db.transaction("rounds").objectStore("rounds").getAll());
  return rounds.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// Commit a clip and its journal entry together. Never acknowledge a failed write.
export async function saveRound(round: RoundRecord, media?: { id: string; file?: Blob }): Promise<void> {
  // File-backed Blob writes can stall in private WebKit contexts. Read the
  // short clip before opening the transaction and store its bytes instead.
  const clip = media?.file && { data: await media.file.arrayBuffer(), type: media.file.type };
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(media ? ["rounds", "media"] : ["rounds"], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore("rounds").put(round);
    if (clip && media) tx.objectStore("media").put(clip, media.id);
    else if (media) tx.objectStore("media").delete(media.id);
  });
}

export async function getMedia(id: string): Promise<Blob | undefined> {
  const db = await openDb();
  const saved: Blob | { data: ArrayBuffer; type: string } | undefined = await read(
    db.transaction("media").objectStore("media").get(id),
  );
  if (!saved || saved instanceof Blob) return saved;
  return new Blob([saved.data], { type: saved.type });
}

export async function attachGps(roundId: string, shotId: string, gps: GpsFix): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("rounds", "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    const store = tx.objectStore("rounds");
    const req = store.get(roundId);
    req.onsuccess = () => {
      const round: RoundRecord | undefined = req.result;
      const shot = round?.shots.find((s) => s.id === shotId);
      if (shot) {
        shot.gps = gps;
        store.put(round);
      }
    };
  });
}
