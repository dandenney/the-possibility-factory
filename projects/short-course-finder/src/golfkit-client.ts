import {
  buildScanTiles,
  classifyFromHoles,
  dedupeCandidates,
  haversineMiles,
  selectCandidatesForHoleChecks,
  sortCourses,
  type RawCandidate,
} from "./classify.ts";
import type { FoundCourse, HoleSummary, ScanResponse, SearchCenter } from "./types.ts";

const WIDE_HOLES_BUDGET = 18;
const HOLES_BATCH_SIZE = 6;
const DISCOVER_CONCURRENCY = 3;
const HOLES_CONCURRENCY = 3;

export interface ScanProgress {
  phase: "geocode" | "discover" | "holes";
  done: number;
  total: number;
  costMicros: number;
  candidatesFound?: number;
}

async function postApi<T>(payload: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/golfkit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) {
    throw new Error(data?.error ?? `Search failed (HTTP ${res.status})`);
  }
  return data;
}

async function runPool<T, R>(items: T[], limit: number, fn: (item: T, idx: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      out[current] = await fn(items[current]!, current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

export async function checkLiveHealth(): Promise<boolean> {
  try {
    const data = await postApi<{ configured?: boolean }>({ action: "health" });
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function checkCourseHoles(
  courseId: string,
): Promise<{ holes: HoleSummary[]; costMicros: number }> {
  const res = await postApi<{ holesById: Record<string, HoleSummary[]>; costMicros: number }>({
    action: "check-holes",
    courseIds: [courseId],
  });
  return {
    holes: res.holesById?.[courseId] ?? [],
    costMicros: res.costMicros || 0,
  };
}

export async function scanArea(
  params: {
    query?: string;
    latitude?: number;
    longitude?: number;
    label?: string;
    radiusMiles: number;
  },
  onProgress?: (progress: ScanProgress) => void,
): Promise<ScanResponse> {
  const radiusMiles = Math.min(240, Math.max(5, Math.round(params.radiusMiles)));

  // Standard single-tile scan (<= 120 mi) runs in a single server call.
  if (radiusMiles <= 120) {
    return postApi<ScanResponse>({ action: "scan", ...params, radiusMiles });
  }

  // Wide regional scan (> 120 mi): client-orchestrated 2-phase tiling to stay
  // well within GolfKit's 200 km per-query cap and Netlify's function timeout.
  let center: SearchCenter;
  if (typeof params.latitude === "number" && typeof params.longitude === "number") {
    center = {
      latitude: params.latitude,
      longitude: params.longitude,
      label: params.label || `${params.latitude.toFixed(3)}, ${params.longitude.toFixed(3)}`,
    };
  } else {
    onProgress?.({ phase: "geocode", done: 0, total: 1, costMicros: 0 });
    const geo = await postApi<{ center: SearchCenter }>({ action: "geocode", query: params.query });
    center = geo.center;
  }

  const tiles = buildScanTiles(center.latitude, center.longitude, radiusMiles);
  let totalCost = 0;
  let tilesDone = 0;
  const rawAll: RawCandidate[] = [];
  let failedTiles = 0;
  let lastError: string | null = null;

  onProgress?.({ phase: "discover", done: 0, total: tiles.length, costMicros: 0 });

  await runPool(tiles, DISCOVER_CONCURRENCY, async (tile) => {
    try {
      const res = await postApi<{ candidates: RawCandidate[]; costMicros: number }>({
        action: "discover",
        latitude: tile.latitude,
        longitude: tile.longitude,
        radiusKm: tile.radiusKm,
      });
      totalCost += res.costMicros || 0;
      rawAll.push(...(res.candidates ?? []));
    } catch (err) {
      failedTiles++;
      lastError = err instanceof Error ? err.message : "Tile discovery failed";
    } finally {
      tilesDone++;
      onProgress?.({
        phase: "discover",
        done: tilesDone,
        total: tiles.length,
        costMicros: totalCost,
        candidatesFound: rawAll.length,
      });
    }
  });

  if (failedTiles === tiles.length && lastError) {
    throw new Error(lastError);
  }

  const uniqueInRadius = dedupeCandidates(rawAll)
    .map((c) => ({
      ...c,
      distanceMiles: Math.round(haversineMiles(center.latitude, center.longitude, c.latitude, c.longitude) * 10) / 10,
    }))
    .filter((c) => c.distanceMiles <= radiusMiles);

  const toCheck = selectCandidatesForHoleChecks(
    uniqueInRadius,
    center.latitude,
    center.longitude,
    WIDE_HOLES_BUDGET,
    true,
  );

  const batches: string[][] = [];
  for (let i = 0; i < toCheck.length; i += HOLES_BATCH_SIZE) {
    batches.push(toCheck.slice(i, i + HOLES_BATCH_SIZE).map((c) => c.id));
  }

  const holesById = new Map<string, HoleSummary[]>();
  let checkedDone = 0;
  if (batches.length > 0) {
    onProgress?.({ phase: "holes", done: 0, total: toCheck.length, costMicros: totalCost });
    await runPool(batches, HOLES_CONCURRENCY, async (ids) => {
      try {
        const res = await postApi<{ holesById: Record<string, HoleSummary[]>; costMicros: number }>({
          action: "check-holes",
          courseIds: ids,
        });
        totalCost += res.costMicros || 0;
        for (const [id, holes] of Object.entries(res.holesById ?? {})) {
          holesById.set(id, holes);
        }
      } finally {
        checkedDone += ids.length;
        onProgress?.({
          phase: "holes",
          done: Math.min(checkedDone, toCheck.length),
          total: toCheck.length,
          costMicros: totalCost,
        });
      }
    });
  }

  const courses: FoundCourse[] = uniqueInRadius.map((c) => {
    const holes = holesById.get(c.id) ?? [];
    const stats = classifyFromHoles(c.name, holes);
    return {
      id: c.id,
      name: c.name,
      city: c.city,
      state: c.state,
      latitude: c.latitude,
      longitude: c.longitude,
      distanceMiles: c.distanceMiles,
      access: c.access,
      holeGeometryAvailable: c.holeGeometryAvailable,
      ...stats,
      holes,
      grassyUrl: `https://www.grassy.golf/course/${c.id}`,
      source: "golfkit",
    };
  });

  return {
    center,
    radiusMiles,
    courses: sortCourses(courses, "category"),
    scannedCount: uniqueInRadius.length,
    holesCheckedCount: toCheck.length,
    costMicros: totalCost,
    source: "golfkit",
    tilesScanned: tiles.length,
  };
}
