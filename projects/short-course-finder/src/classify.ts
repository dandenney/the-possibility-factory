import type { CourseCategory, FoundCourse, HoleSummary } from "./types.ts";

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
      if (dist > 0.3) return false;
      const kNorm = normalizeName(k.name);
      return kNorm === normName || kNorm.includes(normName) || normName.includes(kNorm);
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
