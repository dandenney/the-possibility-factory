import type { SavedEntry, SavedStatus } from "./types.ts";

/**
 * Persists only courseIds and the user's own Want to Play / Played status.
 * Never stores any GolfKit course metadata (honoring GolfKit API terms).
 */
const STORAGE_KEY = "short-course-finder:saved:v1";

export type SavedMap = Record<string, SavedEntry>;

export function loadSaved(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): SavedMap {
  if (!storage) return {};
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: SavedMap = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== "object") continue;
      const entry = value as Record<string, unknown>;
      if (entry.status !== "want" && entry.status !== "played") continue;
      const updatedAt = typeof entry.updatedAt === "number" ? entry.updatedAt : Date.now();
      out[id] = { status: entry.status, updatedAt };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveSaved(map: SavedMap, storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota / private-mode storage errors.
  }
}

export function toggleSavedStatus(map: SavedMap, courseId: string, status: SavedStatus, now = Date.now()): SavedMap {
  const next: SavedMap = { ...map };
  if (next[courseId]?.status === status) {
    delete next[courseId];
  } else {
    next[courseId] = { status, updatedAt: now };
  }
  return next;
}
