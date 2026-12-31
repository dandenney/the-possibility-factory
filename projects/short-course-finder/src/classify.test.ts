import { describe, expect, it } from "vitest";
import {
  buildScanTiles,
  classifyFromHoles,
  dedupeCandidates,
  estimateDriveTime,
  formatCost,
  groupCoursesByArea,
  haversineMiles,
  matchesShortCourseName,
  selectCandidatesForHoleChecks,
  weatherForecastUrl,
} from "./classify.ts";
import type { FoundCourse } from "./types.ts";

describe("classifyFromHoles", () => {
  it("classifies a 9-hole all-par-3 course as par3", () => {
    const holes = [160, 97, 52, 118, 134, 88, 145, 102, 129].map((yards, i) => ({
      number: i + 1,
      par: 3,
      yards,
    }));
    const stats = classifyFromHoles("Harpeth Valley Golf Center", holes);
    expect(stats.category).toBe("par3");
    expect(stats.holesCount).toBe(9);
    expect(stats.totalPar).toBe(27);
    expect(stats.totalYards).toBe(1025);
    expect(stats.minYards).toBe(52);
    expect(stats.maxYards).toBe(160);
  });

  it("classifies a mostly-par-3 course with one par 4 (VinnyLinks shape) as par3", () => {
    const pars = [3, 3, 3, 3, 3, 3, 3, null, null, 4, 3, 3, 3, 3, 3, 3, 3, 3];
    const holes = pars.map((par, i) => ({ number: i + 1, par, yards: par === 4 ? 250 : 120 }));
    const stats = classifyFromHoles("VinnyLinks", holes);
    expect(stats.category).toBe("par3");
    expect(stats.par3Count).toBe(15);
    expect(stats.par4Count).toBe(1);
  });

  it("classifies a mixed par-3/par-4 executive 9 as executive", () => {
    const pars = [4, 3, 3, 4, 3, 3, 4, 3, 3]; // par 30 -> avg 3.33
    const holes = pars.map((par, i) => ({ number: i + 1, par, yards: par === 4 ? 290 : 140 }));
    const stats = classifyFromHoles("Oak Hollow", holes);
    expect(stats.category).toBe("executive");
    expect(stats.totalPar).toBe(30);
  });

  it("classifies a 9-hole par-33 executive course (Percy Warner shape) as executive", () => {
    const pars = [3, 4, 4, 4, 3, 3, 4, 4, 4]; // par 33 -> avg 3.67
    const yards = [119, 370, 257, 324, 164, 176, 308, 243, 250];
    const holes = pars.map((par, i) => ({ number: i + 1, par, yards: yards[i]! }));
    const stats = classifyFromHoles("Percy Warner GC", holes);
    expect(stats.category).toBe("executive");
    expect(stats.totalPar).toBe(33);
    expect(stats.totalYards).toBe(2211);
  });

  it("classifies a short 9-hole par-34 as executive, but a long par-34 as regulation", () => {
    const pars = [4, 4, 4, 4, 4, 4, 4, 3, 3]; // par 34 -> avg 3.78
    const shortHoles = pars.map((par, i) => ({ number: i + 1, par, yards: 250 }));
    const longHoles = pars.map((par, i) => ({ number: i + 1, par, yards: 360 }));
    expect(classifyFromHoles("Short Exec 9", shortHoles).category).toBe("executive");
    expect(classifyFromHoles("Long Par 34", longHoles).category).toBe("regulation");
  });

  it("classifies a standard par-36 nine as regulation", () => {
    const pars = [4, 5, 3, 4, 4, 3, 5, 4, 4]; // par 36 -> avg 4.0
    const holes = pars.map((par, i) => ({ number: i + 1, par, yards: 350 }));
    expect(classifyFromHoles("Standard GC", holes).category).toBe("regulation");
  });

  it("falls back to likely-short when unmapped but named Par 3 or Executive", () => {
    expect(classifyFromHoles("The Little Course", []).category).toBe("likely-short");
    expect(classifyFromHoles("Sunnyvale Executive Golf", []).category).toBe("likely-short");
    expect(classifyFromHoles("Plain Country Golf", []).category).toBe("unverified");
  });
});

describe("dedupeCandidates", () => {
  it("drops private clubs and keeps the mapped duplicate over an unmapped stub", () => {
    const out = dedupeCandidates([
      {
        id: "1",
        name: "Private Club",
        city: "Nashville",
        state: "TN",
        latitude: 36.1,
        longitude: -86.8,
        access: "Private",
        holeGeometryAvailable: true,
      },
      {
        id: "101306",
        name: "VinnyLinks Golf Course",
        city: "Nashville",
        state: "TN",
        latitude: 36.185,
        longitude: -86.735,
        access: null,
        holeGeometryAvailable: false,
      },
      {
        id: "44207",
        name: "The First Tee of Nashville @ The Vinnylinks",
        city: "Nashville",
        state: "TN",
        latitude: 36.186,
        longitude: -86.734,
        access: "Public",
        holeGeometryAvailable: true,
      },
    ]);
    expect(out.map((c) => c.id)).toEqual(["44207"]);
  });
});

describe("helpers", () => {
  it("matches short-course name patterns", () => {
    expect(matchesShortCourseName("Meadow Par-3")).toBe(true);
    expect(matchesShortCourseName("Pitch & Putt Park")).toBe(true);
    expect(matchesShortCourseName("Gaylord Springs Golf Links")).toBe(false);
  });

  it("formats microdollar costs clearly", () => {
    expect(formatCost(0)).toBe("$0.00");
    expect(formatCost(2000)).toBe("$0.0020");
    expect(formatCost(24000)).toBe("$0.024");
  });

  it("estimates drive times and builds NWS weather URLs", () => {
    expect(estimateDriveTime(8)).toBe("< 20 min");
    expect(estimateDriveTime(42)).toBe("~42 min");
    expect(estimateDriveTime(120)).toBe("~2 hr");
    expect(estimateDriveTime(150)).toBe("~2.5 hr");
    expect(estimateDriveTime(240)).toBe("~4 hr");
    expect(weatherForecastUrl(36.1627, -86.7816)).toBe(
      "https://forecast.weather.gov/MapClick.php?lat=36.1627&lon=-86.7816",
    );
  });
});

describe("buildScanTiles", () => {
  it("uses 1 tile for radii up to 120 miles", () => {
    const tiles = buildScanTiles(36.1627, -86.7816, 100);
    expect(tiles).toHaveLength(1);
    expect(tiles[0]!.radiusKm).toBeLessThanOrEqual(200);
  });

  it("uses 7 tiles for 180 miles and 9 tiles for 240 miles, all <= 200km", () => {
    const t180 = buildScanTiles(36.1627, -86.7816, 180);
    expect(t180).toHaveLength(7);
    expect(t180.every((t) => t.radiusKm <= 200)).toBe(true);

    const t240 = buildScanTiles(36.1627, -86.7816, 240);
    expect(t240).toHaveLength(9);
    expect(t240.every((t) => t.radiusKm <= 200)).toBe(true);

    // Every point on the 240-mile perimeter is covered by at least one tile.
    for (let deg = 0; deg < 360; deg += 10) {
      const rad = (deg * Math.PI) / 180;
      const lat = 36.1627 + (240 / 69.0) * Math.cos(rad);
      const lng = -86.7816 + (240 / (69.0 * Math.cos((36.1627 * Math.PI) / 180))) * Math.sin(rad);
      const covered = t240.some((tile) => haversineMiles(tile.latitude, tile.longitude, lat, lng) <= tile.radiusKm / 1.60934);
      expect(covered).toBe(true);
    }
  });
});

describe("selectCandidatesForHoleChecks", () => {
  it("prioritizes name-matched courses and spreads remaining checks across sectors", () => {
    const candidates = [
      // 4 close courses near center
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `center-${i}`,
        name: `Center Course ${i}`,
        city: "Nashville",
        state: "TN",
        latitude: 36.16 + i * 0.01,
        longitude: -86.78,
        access: "Public",
        holeGeometryAvailable: true,
        distanceMiles: 5 + i,
      })),
      // 2 distant courses to the south (Huntsville)
      {
        id: "south-1",
        name: "Huntsville Course",
        city: "Huntsville",
        state: "AL",
        latitude: 34.73,
        longitude: -86.58,
        access: "Public",
        holeGeometryAvailable: true,
        distanceMiles: 100,
      },
      // 1 distant name-matched par-3 to the north (Louisville)
      {
        id: "north-par3",
        name: "Louisville Par 3",
        city: "Louisville",
        state: "KY",
        latitude: 38.25,
        longitude: -85.75,
        access: "Public",
        holeGeometryAvailable: true,
        distanceMiles: 175,
      },
    ];

    const picked = selectCandidatesForHoleChecks(candidates, 36.16, -86.78, 3, true);
    expect(picked.map((c) => c.id)).toContain("north-par3");
    expect(picked.map((c) => c.id)).toContain("south-1");
    expect(picked).toHaveLength(3);
  });
});

describe("groupCoursesByArea", () => {
  function stubCourse(overrides: Partial<FoundCourse> & Pick<FoundCourse, "id" | "name" | "city" | "state" | "latitude" | "longitude" | "distanceMiles" | "category">): FoundCourse {
    return {
      access: "Public",
      holeGeometryAvailable: true,
      holesCount: 9,
      totalPar: 27,
      avgPar: 3,
      totalYards: 1100,
      minYards: 90,
      maxYards: 155,
      par3Count: 9,
      par4Count: 0,
      par5Count: 0,
      holes: [],
      grassyUrl: "https://www.grassy.golf/course/1",
      source: "golfkit",
      ...overrides,
    };
  }

  it("clusters nearby suburbs into one metro area and ranks by most courses first", () => {
    const courses: FoundCourse[] = [
      stubCourse({ id: "1", name: "Harpeth", city: "Nashville", state: "TN", latitude: 36.07, longitude: -86.91, distanceMiles: 9, category: "par3" }),
      stubCourse({ id: "2", name: "Little Course", city: "Franklin", state: "TN", latitude: 35.95, longitude: -86.85, distanceMiles: 15, category: "par3" }),
      stubCourse({ id: "3", name: "Hampton Cove Short", city: "Owens Cross Roads", state: "AL", latitude: 34.67, longitude: -86.47, distanceMiles: 105, category: "par3" }),
      stubCourse({ id: "4", name: "Huntsville Exec", city: "Huntsville", state: "AL", latitude: 34.73, longitude: -86.58, distanceMiles: 100, category: "executive" }),
      stubCourse({ id: "5", name: "Huntsville Par 3", city: "Huntsville", state: "AL", latitude: 34.75, longitude: -86.6, distanceMiles: 99, category: "par3" }),
      stubCourse({ id: "6", name: "Knoxville Par 3", city: "Knoxville", state: "TN", latitude: 35.96, longitude: -83.92, distanceMiles: 162, category: "par3" }),
    ];

    const areas = groupCoursesByArea(courses, 25);
    expect(areas).toHaveLength(3);
    // Huntsville has 3 (2 Huntsville + 1 Owens Cross Roads), Nashville has 2, Knoxville has 1.
    expect(areas[0]!.label).toBe("Huntsville, AL area");
    expect(areas[0]!.courses).toHaveLength(3);
    expect(areas[0]!.otherCities).toEqual(["Owens Cross Roads"]);
    expect(areas[0]!.par3Count).toBe(2);
    expect(areas[0]!.executiveCount).toBe(1);

    expect(areas[1]!.label).toBe("Nashville, TN area");
    expect(areas[1]!.courses).toHaveLength(2);
    expect(areas[1]!.otherCities).toEqual(["Franklin"]);

    expect(areas[2]!.label).toBe("Knoxville, TN");
    expect(areas[2]!.courses).toHaveLength(1);
  });
});
