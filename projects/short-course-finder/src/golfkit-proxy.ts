import {
  classifyFromHoles,
  dedupeCandidates,
  haversineMiles,
  matchesShortCourseName,
  sortCourses,
  type RawCandidate,
} from "./classify.ts";
import type { FoundCourse, HoleSummary, ScanResponse, SearchCenter } from "./types.ts";

const GOLFKIT_BASE = "https://api.golfkit.dev/v1/tools";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const MAX_HOLES_CHECKS = 24;
const CONCURRENCY = 5;

const PRESET_CENTERS: Record<string, SearchCenter> = {
  "nashville, tn": { latitude: 36.1627, longitude: -86.7816, label: "Nashville, TN" },
  "st. petersburg, fl": { latitude: 27.7676, longitude: -82.6403, label: "St. Petersburg, FL" },
  "st petersburg, fl": { latitude: 27.7676, longitude: -82.6403, label: "St. Petersburg, FL" },
  "scottsdale, az": { latitude: 33.4942, longitude: -111.9261, label: "Scottsdale, AZ" },
  "austin, tx": { latitude: 30.2672, longitude: -97.7431, label: "Austin, TX" },
  "pinehurst, nc": { latitude: 35.1954, longitude: -79.4695, label: "Pinehurst, NC" },
};

interface RawToolResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
  costMicros: number;
  error?: string;
}

async function callGolfKit(
  apiKey: string,
  tool: string,
  body: Record<string, unknown>,
): Promise<RawToolResult> {
  try {
    const res = await fetch(`${GOLFKIT_BASE}/${tool}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const usage = (json?.usage as Record<string, unknown> | undefined) ?? {};
    const costMicros = typeof usage.costMicros === "number" ? usage.costMicros : 0;

    if (!res.ok) {
      const errObj = json?.error as Record<string, unknown> | undefined;
      return {
        ok: false,
        status: res.status,
        data: null,
        costMicros,
        error: typeof errObj?.message === "string" ? errObj.message : `GolfKit ${tool} returned HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: (json?.data as Record<string, unknown> | null) ?? json,
      costMicros,
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      data: null,
      costMicros: 0,
      error: err instanceof Error ? err.message : "Network error reaching GolfKit",
    };
  }
}

async function geocodePlace(query: string): Promise<SearchCenter | null> {
  const key = query.trim().toLowerCase();
  const preset = PRESET_CENTERS[key];
  if (preset) return preset;

  const url = `${NOMINATIM_URL}?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "short-course-finder/0.1 (https://github.com/dandenney/the-possibility-factory)" },
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
  const hit = rows[0];
  if (!hit?.lat || !hit?.lon) return null;
  const latitude = Number(hit.lat);
  const longitude = Number(hit.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const parts = (hit.display_name ?? query).split(",").map((p) => p.trim());
  const label = parts.slice(0, 2).join(", ") || query;
  return { latitude, longitude, label };
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function asNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function parseSearchResults(data: Record<string, unknown> | null): RawCandidate[] {
  const raw = Array.isArray(data?.results) ? data.results : [];
  const out: RawCandidate[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = String(obj.id ?? "").trim();
    const name = asStr(obj.name);
    const latitude = asNum(obj.latitude);
    const longitude = asNum(obj.longitude);
    if (!id || !name || latitude === null || longitude === null) continue;
    out.push({
      id,
      name,
      city: asStr(obj.city),
      state: asStr(obj.state),
      latitude,
      longitude,
      access: typeof obj.access === "string" ? obj.access : null,
      holeGeometryAvailable: Boolean(obj.holeGeometryAvailable),
    });
  }
  return out;
}

function parseHoles(data: Record<string, unknown> | null): HoleSummary[] {
  const raw = Array.isArray(data?.holes) ? data.holes : [];
  const out: HoleSummary[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const number = asNum(obj.number);
    if (number === null) continue;
    out.push({
      number,
      par: asNum(obj.par),
      yards: asNum(obj.yards),
    });
  }
  return out.sort((a, b) => a.number - b.number);
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await fn(items[current]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

export async function handleFinderRequest(
  payload: Record<string, unknown>,
  apiKey: string | undefined,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const action = asStr(payload.action);

  if (action === "health") {
    return { status: 200, body: { configured: Boolean(apiKey && apiKey.trim().length > 0) } };
  }

  if (action !== "scan") {
    return { status: 400, body: { error: "Unknown action. Expected 'health' or 'scan'." } };
  }

  if (!apiKey || !apiKey.trim()) {
    return {
      status: 503,
      body: { error: "Live GolfKit API key is not configured on this server. Try Demo Mode or set GOLFKIT_API_KEY." },
    };
  }

  const rawRadius = asNum(payload.radiusMiles) ?? 25;
  const radiusMiles = Math.min(120, Math.max(5, Math.round(rawRadius)));
  const radiusKm = Math.min(200, Math.max(8, Math.round(radiusMiles * 1.60934)));

  let center: SearchCenter | null = null;
  const lat = asNum(payload.latitude);
  const lng = asNum(payload.longitude);
  if (lat !== null && lng !== null) {
    center = {
      latitude: lat,
      longitude: lng,
      label: asStr(payload.label) || `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
    };
  } else {
    const query = asStr(payload.query);
    if (!query) {
      return { status: 400, body: { error: "Provide a city/place query or latitude/longitude." } };
    }
    center = await geocodePlace(query);
    if (!center) {
      return { status: 404, body: { error: `Could not locate "${query}". Try a US city and state like "Nashville, TN".` } };
    }
  }

  let totalCost = 0;
  const queries = ["public", "par 3", "executive"];
  const searchRuns = await Promise.all(
    queries.map((q) =>
      callGolfKit(apiKey, "search_courses", {
        query: q,
        latitude: center.latitude,
        longitude: center.longitude,
        radiusKm,
        limit: 20,
      }),
    ),
  );

  for (const r of searchRuns) totalCost += r.costMicros;
  const firstErr = searchRuns.find((r) => !r.ok);
  if (searchRuns.every((r) => !r.ok) && firstErr) {
    return { status: firstErr.status, body: { error: firstErr.error ?? "GolfKit search failed", costMicros: totalCost } };
  }

  const rawCandidates = searchRuns.flatMap((r) => parseSearchResults(r.data));
  const unique = dedupeCandidates(rawCandidates).map((c) => ({
    ...c,
    distanceMiles: Math.round(haversineMiles(center.latitude, center.longitude, c.latitude, c.longitude) * 10) / 10,
  }));

  // Prioritize name-matched short courses, then closest courses with mapped hole geometry.
  const toCheck = unique
    .filter((c) => c.holeGeometryAvailable)
    .sort(
      (a, b) =>
        Number(matchesShortCourseName(b.name)) - Number(matchesShortCourseName(a.name)) ||
        a.distanceMiles - b.distanceMiles,
    )
    .slice(0, MAX_HOLES_CHECKS);

  const holesById = new Map<string, HoleSummary[]>();
  const holeRuns = await mapWithConcurrency(toCheck, CONCURRENCY, async (c) => {
    const res = await callGolfKit(apiKey, "list_holes", { courseId: c.id });
    return { id: c.id, res };
  });

  for (const { id, res } of holeRuns) {
    totalCost += res.costMicros;
    if (res.ok) holesById.set(id, parseHoles(res.data));
  }

  const courses: FoundCourse[] = unique.map((c) => {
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

  const body: ScanResponse = {
    center,
    radiusMiles,
    courses: sortCourses(courses, "category"),
    scannedCount: unique.length,
    holesCheckedCount: toCheck.length,
    costMicros: totalCost,
    source: "golfkit",
  };

  return { status: 200, body: body as unknown as Record<string, unknown> };
}
