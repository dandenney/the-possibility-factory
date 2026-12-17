import type {
  CourseBundle,
  CourseSearchResult,
  Gender,
  GreenSlopeInfo,
  HoleHazard,
  TeeOption,
  TeeRecommendation,
} from "./types.ts";

export interface SessionCost {
  totalMicros: number;
  lastMicros: number;
  calls: number;
}

async function postProxy<T>(payload: Record<string, unknown>): Promise<T & { costMicros?: number }> {
  const res = await fetch("/api/golfkit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : `Request failed (HTTP ${res.status})`);
  }
  return data as T & { costMicros?: number };
}

export async function checkLiveStatus(): Promise<boolean> {
  try {
    const res = await postProxy<{ configured: boolean }>({ action: "status" });
    return Boolean(res.configured);
  } catch {
    return false;
  }
}

export async function searchCourses(query: string): Promise<{ results: CourseSearchResult[]; costMicros: number }> {
  const res = await postProxy<{ results: CourseSearchResult[] }>({ action: "search", query });
  return { results: res.results ?? [], costMicros: res.costMicros ?? 0 };
}

export async function loadCourseTees(params: {
  courseId: string | number;
  driverYards?: number;
  handicapIndex?: number | null;
  gender?: Gender;
}): Promise<{
  course: { courseId: string | number; name: string; location: string; access?: string; altitudeFeet?: number };
  tees: TeeOption[];
  recommendedTee?: TeeRecommendation;
  costMicros: number;
}> {
  const res = await postProxy<{
    course: { courseId: string | number; name: string; location: string; access?: string; altitudeFeet?: number };
    tees: TeeOption[];
    recommendedTee?: TeeRecommendation;
  }>({
    action: "course",
    courseId: params.courseId,
    ...(params.driverYards ? { driverYards: params.driverYards } : {}),
    ...(params.handicapIndex !== null && params.handicapIndex !== undefined
      ? { handicapIndex: params.handicapIndex }
      : {}),
    ...(params.gender ? { gender: params.gender } : {}),
  });
  return {
    course: res.course,
    tees: res.tees ?? [],
    recommendedTee: res.recommendedTee,
    costMicros: res.costMicros ?? 0,
  };
}

export async function loadCourseSheet(params: {
  courseId: string | number;
  tee: string;
  gender?: Gender;
  handicapIndex?: number | null;
  courseName: string;
  courseLocation: string;
  courseAccess?: string;
  altitudeFeet?: number;
}): Promise<{ bundle: CourseBundle; costMicros: number }> {
  const res = await postProxy<{ bundle: CourseBundle }>({
    action: "sheet",
    ...params,
    ...(params.handicapIndex === null ? { handicapIndex: undefined } : {}),
  });
  return { bundle: res.bundle, costMicros: res.costMicros ?? 0 };
}

export async function enrichHoles(params: {
  courseId: string | number;
  holes: number[];
  tee?: string;
}): Promise<{
  enriched: Record<
    number,
    {
      elevationNetFeet?: number;
      greenDepthYards?: number;
      greenSlope?: GreenSlopeInfo;
      hazards: HoleHazard[];
    }
  >;
  costMicros: number;
}> {
  const res = await postProxy<{
    enriched: Record<
      number,
      {
        elevationNetFeet?: number;
        greenDepthYards?: number;
        greenSlope?: GreenSlopeInfo;
        hazards: HoleHazard[];
      }
    >;
  }>({
    action: "enrich-holes",
    courseId: params.courseId,
    holes: params.holes,
    ...(params.tee ? { tee: params.tee } : {}),
  });
  return { enriched: res.enriched ?? {}, costMicros: res.costMicros ?? 0 };
}

export function formatMicros(micros: number): string {
  const dollars = micros / 1_000_000;
  if (dollars === 0) return "$0.00";
  if (dollars < 0.01) return `$${dollars.toFixed(4)}`;
  return `$${dollars.toFixed(3)}`;
}
