import type { AreaCluster, CourseCategory, FoundCourse, HoleSummary, ScanTile } from "./types.ts";

const SHORT_NAME_RE = /\b(par[\s-]?3|exec(utive)?|pitch\s*&?\s*putt|short\s*course|chip\s*&?\s*putt|little\s*course|par[\s-]?three)\b/i;

export function matchesShortCourseName(name: string): boolean {
  return SHORT_NAME_RE.test(name);
}

export interface HoleStats {
  category: CourseCategory;
  holesCount: number | null;
  totalPar: number | null;
  avgPar: number | null;
  totalYards: number | null;
  minYards: number | null;
  maxYards: number | null;
  par3Count: number;
  par4Count: number;
  par5Count: number;
}

/**
 * Classifies a course from its hole-by-hole par/yardage data, falling back to
 * name matching when hole data is unavailable.
 */
export function classifyFromHoles(name: string, holes: HoleSummary[]): HoleStats {
  const knownPars = holes.map((h) => h.par).filter((p): p is number => typeof p === "number" && p >= 2 && p <= 6);
  const knownYards = holes.map((h) => h.yards).filter((y): y is number => typeof y === "number" && y >= 25 && y <= 800);

  const par3Count = knownPars.filter((p) => p <= 3).length;
  const par4Count = knownPars.filter((p) => p === 4).length;
  const par5Count = knownPars.filter((p) => p >= 5).length;

  const holesCount = holes.length > 0 ? holes.length : null;
  const totalPar = knownPars.length > 0 ? knownPars.reduce((a, b) => a + b, 0) : null;
  const avgPar = knownPars.length > 0 && totalPar !== null ? totalPar / knownPars.length : null;
  const totalYards = knownYards.length > 0 ? knownYards.reduce((a, b) => a + b, 0) : null;
  const minYards = knownYards.length > 0 ? Math.min(...knownYards) : null;
  const maxYards = knownYards.length > 0 ? Math.max(...knownYards) : null;

  const avgYards = knownYards.length > 0 && totalYards !== null ? totalYards / knownYards.length : null;

  let category: CourseCategory;
  if (knownPars.length >= 3 && avgPar !== null) {
    if (avgPar <= 3.12 || par3Count / knownPars.length >= 0.85) {
      category = "par3";
    } else if (avgPar <= 3.72 || (avgPar <= 3.8 && avgYards !== null && avgYards <= 285)) {
      category = "executive";
    } else {
      category = "regulation";
    }
  } else if (matchesShortCourseName(name)) {
    category = "likely-short";
  } else {
    category = "unverified";
  }

  return {
    category,
    holesCount,
    totalPar,
    avgPar,
    totalYards,
    minYards,
    maxYards,
    par3Count,
    par4Count,
    par5Count,
  };
}

export function isShortCategory(category: CourseCategory): boolean {
  return category === "par3" || category === "executive" || category === "likely-short";
}

export function haversineMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface RawCandidate {
  id: string;
  name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  access: string | null;
  holeGeometryAvailable: boolean;
}

/**
 * Removes private-only clubs and collapses duplicate stub entries that share
 * nearly identical coordinates (preferring the entry with mapped hole geometry).
 */
export function dedupeCandidates(raw: RawCandidate[]): RawCandidate[] {
  const byId = new Map<string, RawCandidate>();
  for (const c of raw) {
    if ((c.access ?? "").trim().toLowerCase() === "private") continue;
    const existing = byId.get(c.id);
    if (!existing || (!existing.holeGeometryAvailable && c.holeGeometryAvailable)) {
      byId.set(c.id, c);
    }
  }

  const list = [...byId.values()].sort(
    (a, b) => Number(b.holeGeometryAvailable) - Number(a.holeGeometryAvailable) || a.name.localeCompare(b.name),
  );

  const kept: RawCandidate[] = [];
  for (const c of list) {
    const normName = normalizeName(c.name);
    const dup = kept.find((k) => {
      const dist = haversineMiles(k.latitude, k.longitude, c.latitude, c.longitude);
      const kNorm = normalizeName(k.name);
      if (kNorm === normName && dist <= 0.6) return true;
      if (dist > 0.3) return false;
      return kNorm.includes(normName) || normName.includes(kNorm);
    });
    if (!dup) kept.push(c);
  }
  return kept;
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(golf|course|club|gc|links|the|of|at)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const CATEGORY_RANK: Record<CourseCategory, number> = {
  par3: 0,
  executive: 1,
  "likely-short": 2,
  unverified: 3,
  regulation: 4,
};

export function sortCourses(courses: FoundCourse[], by: "category" | "distance" | "yards"): FoundCourse[] {
  return [...courses].sort((a, b) => {
    if (by === "distance") {
      return a.distanceMiles - b.distanceMiles || CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category];
    }
    if (by === "yards") {
      const ya = a.totalYards ?? Number.POSITIVE_INFINITY;
      const yb = b.totalYards ?? Number.POSITIVE_INFINITY;
      return ya - yb || a.distanceMiles - b.distanceMiles;
    }
    return CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category] || a.distanceMiles - b.distanceMiles;
  });
}

export function golfNowUrl(c: Pick<FoundCourse, "name" | "state">): string {
  return `https://www.golfnow.com/tee-times?q=${encodeURIComponent(`${c.name} ${c.state}`).replace(/%20/g, "+")}`;
}

export function googleMapsUrl(c: Pick<FoundCourse, "name" | "city" | "state" | "latitude" | "longitude">): string {
  const q = [c.name, c.city, c.state].filter(Boolean).join(" ") || `${c.latitude},${c.longitude}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function formatCost(costMicros: number): string {
  const dollars = costMicros / 1_000_000;
  if (dollars === 0) return "$0.00";
  if (dollars < 0.01) return `$${dollars.toFixed(4)}`;
  return `$${dollars.toFixed(3)}`;
}

export function estimateDriveTime(miles: number): string {
  if (miles < 15) return "< 20 min";
  if (miles < 60) return `~${Math.round(miles)} min`;
  const hrs = (miles / 60).toFixed(1).replace(/\.0$/, "");
  return `~${hrs} hr`;
}

export function weatherForecastUrl(latitude: number, longitude: number): string {
  return `https://forecast.weather.gov/MapClick.php?lat=${latitude.toFixed(4)}&lon=${longitude.toFixed(4)}`;
}

/** Moves (lat, lng) by distanceMiles along bearingDeg (0 = North, 90 = East). */
function offsetLatLng(lat: number, lng: number, distanceMiles: number, bearingDeg: number): { latitude: number; longitude: number } {
  const R = 3958.8;
  const d = distanceMiles / R;
  const brng = (bearingDeg * Math.PI) / 180;
  const lat1 = (lat * Math.PI) / 180;
  const lng1 = (lng * Math.PI) / 180;

  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(brng));
  const lng2 =
    lng1 + Math.atan2(Math.sin(brng) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));

  return {
    latitude: Math.round(((lat2 * 180) / Math.PI) * 1e5) / 1e5,
    longitude: Math.round(((lng2 * 180) / Math.PI) * 1e5) / 1e5,
  };
}

/**
 * Covers a circle of radiusMiles using GolfKit-sized tiles (radiusKm <= 200, ~124 mi).
 * - <= 120 mi: 1 tile
 * - 121–185 mi: 1 center + 6 ring tiles (7 tiles)
 * - 186–240 mi: 1 center + 8 ring tiles (9 tiles)
 */
export function buildScanTiles(centerLat: number, centerLng: number, radiusMiles: number): ScanTile[] {
  const clamped = Math.min(240, Math.max(5, Math.round(radiusMiles)));
  if (clamped <= 120) {
    return [
      {
        latitude: centerLat,
        longitude: centerLng,
        radiusKm: Math.min(200, Math.max(8, Math.round(clamped * 1.60934))),
      },
    ];
  }

  const ringCount = clamped <= 185 ? 6 : 8;
  const ringDistMiles = clamped <= 185 ? clamped * 0.54 : clamped * 0.6;
  const tileRadiusKm = clamped <= 185 ? 190 : 200;

  const tiles: ScanTile[] = [{ latitude: centerLat, longitude: centerLng, radiusKm: tileRadiusKm }];
  for (let i = 0; i < ringCount; i++) {
    const bearing = (360 / ringCount) * i;
    const pt = offsetLatLng(centerLat, centerLng, ringDistMiles, bearing);
    tiles.push({ latitude: pt.latitude, longitude: pt.longitude, radiusKm: tileRadiusKm });
  }
  return tiles;
}

export interface LocatedCandidate extends RawCandidate {
  distanceMiles: number;
}

/**
 * Selects candidates with mapped hole geometry for `list_holes` verification.
 * Always prioritizes name-matched short courses first, then spreads remaining
 * budget across geographic sectors so wide regional scans verify courses in
 * every direction rather than only near the origin.
 */
export function selectCandidatesForHoleChecks(
  candidates: LocatedCandidate[],
  centerLat: number,
  centerLng: number,
  maxChecks: number,
  spreadAcrossSectors: boolean,
): LocatedCandidate[] {
  const mapped = candidates.filter((c) => c.holeGeometryAvailable);
  if (mapped.length <= maxChecks) return mapped;

  if (!spreadAcrossSectors) {
    return [...mapped]
      .sort(
        (a, b) =>
          Number(matchesShortCourseName(b.name)) - Number(matchesShortCourseName(a.name)) ||
          a.distanceMiles - b.distanceMiles,
      )
      .slice(0, maxChecks);
  }

  const nameMatched = mapped
    .filter((c) => matchesShortCourseName(c.name))
    .sort((a, b) => a.distanceMiles - b.distanceMiles);
  const picked: LocatedCandidate[] = nameMatched.slice(0, maxChecks);
  const pickedIds = new Set(picked.map((c) => c.id));

  if (picked.length >= maxChecks) return picked;

  // Bucket remaining candidates into center + 8 directional sectors and pick round-robin.
  const buckets = new Map<number, LocatedCandidate[]>();
  for (const c of mapped) {
    if (pickedIds.has(c.id)) continue;
    let sector = 0;
    if (c.distanceMiles >= 45) {
      const angle = (Math.atan2(c.longitude - centerLng, c.latitude - centerLat) * 180) / Math.PI;
      sector = 1 + (Math.floor(((angle + 360 + 22.5) % 360) / 45) % 8);
    }
    const list = buckets.get(sector) ?? [];
    list.push(c);
    buckets.set(sector, list);
  }
  for (const list of buckets.values()) {
    list.sort((a, b) => a.distanceMiles - b.distanceMiles);
  }

  const sectorKeys = [...buckets.keys()].sort((a, b) => a - b);
  let cursor = 0;
  while (picked.length < maxChecks && sectorKeys.length > 0) {
    const key = sectorKeys[cursor % sectorKeys.length]!;
    const list = buckets.get(key)!;
    const next = list.shift();
    if (next) {
      picked.push(next);
      pickedIds.add(next.id);
    }
    if (list.length === 0) {
      sectorKeys.splice(cursor % sectorKeys.length, 1);
    } else {
      cursor++;
    }
  }

  return picked;
}

/**
 * Groups courses into nearby city/area hubs (within `clusterRadiusMiles`, default 25 mi)
 * sorted by most courses first, then closest distance.
 */
export function groupCoursesByArea(courses: FoundCourse[], clusterRadiusMiles = 25): AreaCluster[] {
  if (!courses.length) return [];

  interface CityBucket {
    city: string;
    state: string;
    lat: number;
    lng: number;
    courses: FoundCourse[];
    minDist: number;
  }

  const byCity = new Map<string, FoundCourse[]>();
  for (const c of courses) {
    const city = c.city.trim() || "Nearby";
    const state = c.state.trim().toUpperCase();
    const key = `${city.toLowerCase()}|${state.toLowerCase()}`;
    const list = byCity.get(key) ?? [];
    list.push(c);
    byCity.set(key, list);
  }

  const buckets: CityBucket[] = [...byCity.values()].map((list) => {
    const first = list[0]!;
    const lat = list.reduce((s, c) => s + c.latitude, 0) / list.length;
    const lng = list.reduce((s, c) => s + c.longitude, 0) / list.length;
    const minDist = Math.min(...list.map((c) => c.distanceMiles));
    return {
      city: first.city.trim() || "Nearby",
      state: first.state.trim().toUpperCase(),
      lat,
      lng,
      courses: list,
      minDist,
    };
  });

  // Largest city buckets seed clusters first; ties break by closest distance.
  buckets.sort((a, b) => b.courses.length - a.courses.length || a.minDist - b.minDist || a.city.localeCompare(b.city));

  const clusters: Array<{
    primaryCity: string;
    state: string;
    otherCities: Set<string>;
    courses: FoundCourse[];
    lat: number;
    lng: number;
  }> = [];

  for (const b of buckets) {
    let target = clusters.find((cl) => haversineMiles(cl.lat, cl.lng, b.lat, b.lng) <= clusterRadiusMiles);
    if (!target) {
      clusters.push({
        primaryCity: b.city,
        state: b.state,
        otherCities: new Set(),
        courses: [...b.courses],
        lat: b.lat,
        lng: b.lng,
      });
    } else {
      const merged = [...target.courses, ...b.courses];
      target.courses = merged;
      if (b.city && b.city.toLowerCase() !== target.primaryCity.toLowerCase()) {
        target.otherCities.add(b.state && b.state !== target.state ? `${b.city}, ${b.state}` : b.city);
      }
      target.lat = merged.reduce((s, c) => s + c.latitude, 0) / merged.length;
      target.lng = merged.reduce((s, c) => s + c.longitude, 0) / merged.length;
    }
  }

  return clusters
    .map((cl) => {
      const otherCities = [...cl.otherCities].sort((a, b) => a.localeCompare(b));
      const base = [cl.primaryCity, cl.state].filter(Boolean).join(", ");
      const label = otherCities.length > 0 ? `${base} area` : base;
      const dists = cl.courses.map((c) => c.distanceMiles);
      return {
        key: `${cl.primaryCity.toLowerCase()}-${cl.state.toLowerCase()}`,
        label,
        primaryCity: cl.primaryCity,
        state: cl.state,
        otherCities,
        latitude: cl.lat,
        longitude: cl.lng,
        minDistanceMiles: Math.min(...dists),
        maxDistanceMiles: Math.max(...dists),
        par3Count: cl.courses.filter((c) => c.category === "par3").length,
        executiveCount: cl.courses.filter((c) => c.category === "executive").length,
        likelyShortCount: cl.courses.filter((c) => c.category === "likely-short").length,
        courses: cl.courses,
      };
    })
    .sort((a, b) => b.courses.length - a.courses.length || a.minDistanceMiles - b.minDistanceMiles);
}
