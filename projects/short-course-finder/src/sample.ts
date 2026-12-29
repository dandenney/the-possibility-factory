import { classifyFromHoles } from "./classify.ts";
import type { FoundCourse, HoleSummary, ScanResponse } from "./types.ts";

function makeSampleCourse(
  id: string,
  name: string,
  city: string,
  state: string,
  latitude: number,
  longitude: number,
  distanceMiles: number,
  holes: HoleSummary[],
): FoundCourse {
  const stats = classifyFromHoles(name, holes);
  return {
    id,
    name,
    city,
    state,
    latitude,
    longitude,
    distanceMiles,
    access: "Public",
    holeGeometryAvailable: holes.length > 0,
    ...stats,
    holes,
    grassyUrl: "https://golfkit.dev",
    source: "sample",
  };
}

/** 100% synthetic demo dataset so the app previews cleanly at zero API cost. */
export function buildSampleScan(): ScanResponse {
  const courses: FoundCourse[] = [
    makeSampleCourse("sample-1", "Cedar Creek Par 3 (Sample)", "Nashville", "TN", 36.078, -86.912, 8.4, [
      { number: 1, par: 3, yards: 138 },
      { number: 2, par: 3, yards: 105 },
      { number: 3, par: 3, yards: 82 },
      { number: 4, par: 3, yards: 156 },
      { number: 5, par: 3, yards: 118 },
      { number: 6, par: 3, yards: 94 },
      { number: 7, par: 3, yards: 164 },
      { number: 8, par: 3, yards: 121 },
      { number: 9, par: 3, yards: 142 },
    ]),
    makeSampleCourse("sample-2", "Riverbend Short 18 (Sample)", "Nashville", "TN", 36.191, -86.731, 3.6, [
      { number: 1, par: 3, yards: 112 },
      { number: 2, par: 3, yards: 145 },
      { number: 3, par: 3, yards: 96 },
      { number: 4, par: 3, yards: 128 },
      { number: 5, par: 3, yards: 134 },
      { number: 6, par: 3, yards: 89 },
      { number: 7, par: 3, yards: 151 },
      { number: 8, par: 4, yards: 248 },
      { number: 9, par: 3, yards: 118 },
      { number: 10, par: 3, yards: 104 },
      { number: 11, par: 3, yards: 139 },
      { number: 12, par: 3, yards: 122 },
      { number: 13, par: 3, yards: 92 },
      { number: 14, par: 3, yards: 144 },
      { number: 15, par: 3, yards: 115 },
      { number: 16, par: 3, yards: 162 },
      { number: 17, par: 3, yards: 101 },
      { number: 18, par: 3, yards: 130 },
    ]),
    makeSampleCourse("sample-3", "Oak Hollow Executive Nine (Sample)", "Franklin", "TN", 35.948, -86.846, 15.2, [
      { number: 1, par: 4, yards: 295 },
      { number: 2, par: 3, yards: 148 },
      { number: 3, par: 3, yards: 126 },
      { number: 4, par: 4, yards: 312 },
      { number: 5, par: 3, yards: 165 },
      { number: 6, par: 3, yards: 114 },
      { number: 7, par: 4, yards: 278 },
      { number: 8, par: 3, yards: 139 },
      { number: 9, par: 3, yards: 152 },
    ]),
    makeSampleCourse("sample-4", "Meadow Pitch & Putt (Sample)", "Brentwood", "TN", 36.021, -86.782, 10.1, []),
    makeSampleCourse("sample-5", "Cumberland Oaks Regulation (Sample)", "Nashville", "TN", 36.215, -86.835, 6.2, [
      { number: 1, par: 4, yards: 382 },
      { number: 2, par: 5, yards: 510 },
      { number: 3, par: 3, yards: 174 },
      { number: 4, par: 4, yards: 405 },
      { number: 5, par: 4, yards: 368 },
      { number: 6, par: 3, yards: 158 },
      { number: 7, par: 5, yards: 525 },
      { number: 8, par: 4, yards: 394 },
      { number: 9, par: 4, yards: 412 },
    ]),
  ];

  return {
    center: { latitude: 36.1627, longitude: -86.7816, label: "Nashville, TN (Demo)" },
    radiusMiles: 25,
    courses,
    scannedCount: courses.length,
    holesCheckedCount: 4,
    costMicros: 0,
    source: "sample",
  };
}
