import type { CourseBundle, HoleData, TeeOption } from "./types.ts";

/**
 * 100% synthetic 18-hole parkland course for zero-cost demo mode and previewing.
 * Never contains GolfKit API responses (honoring GolfKit's no-storage data terms).
 */
export const SAMPLE_TEES: TeeOption[] = [
  { name: "Blue", gender: "M", par: 72, yards: 6385, rating: 70.6, slope: 128 },
  { name: "White", gender: "M", par: 72, yards: 5840, rating: 68.1, slope: 121 },
  { name: "Forward", gender: "F", par: 72, yards: 4920, rating: 68.4, slope: 117 },
];

interface HoleTemplate {
  hole: number;
  par: number;
  blue: number;
  white: number;
  forward: number;
  si: number;
  elev: number;
  depth: number;
  slopePct: number;
  fall: string;
  tier?: string;
  hazards: HoleData["hazards"];
}

const TEMPLATES: HoleTemplate[] = [
  {
    hole: 1, par: 4, blue: 375, white: 345, forward: 295, si: 11, elev: -6, depth: 30, slopePct: 1.9, fall: "back-to-front",
    hazards: [{ kind: "bunker", side: "right", reachYards: 195, carryYards: 222 }],
  },
  {
    hole: 2, par: 5, blue: 515, white: 475, forward: 405, si: 5, elev: 12, depth: 33, slopePct: 2.4, fall: "right-to-left",
    hazards: [
      { kind: "water", side: "left", reachYards: 210, carryYards: 245, penaltyColor: "red" },
      { kind: "bunker", side: "right", reachYards: 390, carryYards: 412 },
    ],
  },
  {
    hole: 3, par: 3, blue: 158, white: 142, forward: 114, si: 15, elev: -9, depth: 27, slopePct: 2.8, fall: "back-right to front-left",
    hazards: [{ kind: "water", side: "front", reachYards: 115, carryYards: 132, penaltyColor: "yellow" }],
  },
  {
    hole: 4, par: 4, blue: 412, white: 378, forward: 318, si: 1, elev: 18, depth: 31, slopePct: 3.4, fall: "left-to-right", tier: "two-tier back shelf",
    hazards: [{ kind: "bunker", side: "left", reachYards: 205, carryYards: 230 }],
  },
  {
    hole: 5, par: 4, blue: 330, white: 305, forward: 260, si: 13, elev: 0, depth: 29, slopePct: 2.1, fall: "back-to-front",
    hazards: [
      { kind: "water", side: "right", reachYards: 205, carryYards: 238, penaltyColor: "red" },
      { kind: "bunker", side: "left", reachYards: 275, carryYards: 292 },
    ],
  },
  {
    hole: 6, par: 3, blue: 174, white: 155, forward: 128, si: 9, elev: 15, depth: 32, slopePct: 3.1, fall: "back-to-front",
    hazards: [{ kind: "bunker", side: "left", reachYards: 138, carryYards: 154 }],
  },
  {
    hole: 7, par: 4, blue: 388, white: 356, forward: 300, si: 7, elev: -12, depth: 28, slopePct: 1.8, fall: "right-to-left",
    hazards: [{ kind: "bunker", side: "right", reachYards: 198, carryYards: 218 }],
  },
  {
    hole: 8, par: 5, blue: 498, white: 462, forward: 392, si: 3, elev: 6, depth: 35, slopePct: 2.6, fall: "front-to-back",
    hazards: [{ kind: "water", side: "right", reachYards: 215, carryYards: 250, penaltyColor: "red" }],
  },
  {
    hole: 9, par: 4, blue: 365, white: 332, forward: 282, si: 17, elev: 9, depth: 30, slopePct: 2.2, fall: "back-to-front",
    hazards: [{ kind: "bunker", side: "left", reachYards: 290, carryYards: 310 }],
  },
  {
    hole: 10, par: 4, blue: 392, white: 360, forward: 305, si: 6, elev: -9, depth: 31, slopePct: 2.5, fall: "left-to-right",
    hazards: [{ kind: "bunker", side: "right", reachYards: 190, carryYards: 215 }],
  },
  {
    hole: 11, par: 3, blue: 146, white: 132, forward: 108, si: 18, elev: -6, depth: 26, slopePct: 2.0, fall: "back-to-front",
    hazards: [{ kind: "bunker", side: "right", reachYards: 118, carryYards: 132 }],
  },
  {
    hole: 12, par: 5, blue: 525, white: 486, forward: 412, si: 4, elev: 15, depth: 34, slopePct: 3.3, fall: "back-left to front-right", tier: "false front",
    hazards: [{ kind: "bunker", side: "left", reachYards: 200, carryYards: 224 }],
  },
  {
    hole: 13, par: 4, blue: 406, white: 372, forward: 312, si: 2, elev: 9, depth: 30, slopePct: 2.9, fall: "right-to-left",
    hazards: [{ kind: "water", side: "left", reachYards: 195, carryYards: 228, penaltyColor: "red" }],
  },
  {
    hole: 14, par: 4, blue: 342, white: 314, forward: 266, si: 14, elev: -15, depth: 28, slopePct: 1.7, fall: "back-to-front",
    hazards: [{ kind: "bunker", side: "right", reachYards: 280, carryYards: 298 }],
  },
  {
    hole: 15, par: 3, blue: 168, white: 150, forward: 122, si: 12, elev: 6, depth: 29, slopePct: 3.5, fall: "right-to-left",
    hazards: [{ kind: "water", side: "left", reachYards: 130, carryYards: 152, penaltyColor: "yellow" }],
  },
  {
    hole: 16, par: 4, blue: 378, white: 346, forward: 292, si: 10, elev: 0, depth: 31, slopePct: 2.3, fall: "back-to-front",
    hazards: [{ kind: "bunker", side: "left", reachYards: 185, carryYards: 210 }],
  },
  {
    hole: 17, par: 5, blue: 492, white: 454, forward: 386, si: 8, elev: -6, depth: 33, slopePct: 2.7, fall: "left-to-right",
    hazards: [{ kind: "water", side: "front", reachYards: 410, carryYards: 438, penaltyColor: "yellow" }],
  },
  {
    hole: 18, par: 4, blue: 321, white: 276, forward: 223, si: 16, elev: 12, depth: 32, slopePct: 2.4, fall: "back-to-front",
    hazards: [{ kind: "bunker", side: "right", reachYards: 180, carryYards: 204 }],
  },
];

export function buildSampleCourse(teeName = "White", handicapIndex: number | null = 24): CourseBundle {
  const tee = SAMPLE_TEES.find((t) => t.name === teeName) ?? SAMPLE_TEES[1]!;
  const courseHandicap =
    handicapIndex !== null && tee.slope && tee.rating && tee.par
      ? Math.round((handicapIndex * tee.slope) / 113 + (tee.rating - tee.par))
      : undefined;

  const holes: HoleData[] = TEMPLATES.map((t) => {
    const yards = tee.name === "Blue" ? t.blue : tee.name === "Forward" ? t.forward : t.white;
    const scale = yards / t.white;
    const strokesReceived =
      courseHandicap !== undefined
        ? Math.floor(courseHandicap / 18) + (t.si <= ((courseHandicap % 18) + 18) % 18 ? 1 : 0)
        : undefined;

    return {
      hole: t.hole,
      par: t.par,
      yards,
      strokeIndex: t.si,
      strokesReceived,
      elevationNetFeet: t.elev,
      greenDepthYards: t.depth,
      greenSlope: {
        slopePercent: t.slopePct,
        fallDirection: t.fall,
        ...(t.tier ? { tierHint: t.tier } : {}),
      },
      hazards: t.hazards.map((h) => ({
        ...h,
        reachYards: Math.round(h.reachYards * scale),
        carryYards: Math.round(h.carryYards * scale),
      })),
      coverage: {
        elevation: true,
        green: true,
        bunkers: t.hazards.filter((h) => h.kind === "bunker").length,
        water: t.hazards.filter((h) => h.kind === "water").length,
      },
      enriched: true,
    };
  });

  return {
    source: "sample",
    courseId: "sample-cumberland-creek",
    name: "Cumberland Creek (Sample)",
    location: "Nashville, TN · Synthetic 18-hole preview",
    access: "public",
    altitudeFeet: 560,
    tee,
    courseHandicap,
    recommendedTee: {
      tee: tee.name,
      gender: tee.gender,
      reason: "Synthetic preview course — search any real course above when GolfKit is connected.",
    },
    holes,
    termsNote: "Synthetic sample data (0 API calls). Live courses fetch real-time from GolfKit with no storage.",
  };
}
