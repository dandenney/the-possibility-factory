import { describe, expect, it } from "vitest";
import { getPreset, TOUR_BASELINES } from "./bag.ts";
import { getHole, HOLES, resolveWaterDrop, surfaceAt } from "./holes.ts";
import { expectedStrokes, simulateHole } from "./sim.ts";

describe("hole geometry", () => {
  it("identifies island green inside water polygon on TPC Sawgrass #17", () => {
    const h = getHole("sawgrass-17");
    expect(surfaceAt(h, h.green.center)).toBe("green");
    expect(surfaceAt(h, { x: 30, y: 137 })).toBe("water");
    const drop = resolveWaterDrop(h, h.tee, { x: 30, y: 137 });
    expect(drop).toEqual(h.dropZone);
  });

  it("identifies fairway, water left, and green on TPC Sawgrass #18", () => {
    const h = getHole("sawgrass-18");
    expect(surfaceAt(h, { x: 5, y: 260 })).toBe("fairway");
    expect(surfaceAt(h, { x: -30, y: 260 })).toBe("water");
    expect(surfaceAt(h, h.pin)).toBe("green");
  });
});

describe("expectedStrokes", () => {
  it("increases with distance and penalizes rough/bunker vs fairway", () => {
    expect(expectedStrokes(200, "fairway")).toBeGreaterThan(expectedStrokes(100, "fairway"));
    expect(expectedStrokes(150, "rough")).toBeGreaterThan(expectedStrokes(150, "fairway"));
    expect(expectedStrokes(150, "bunker")).toBeGreaterThan(expectedStrokes(150, "rough"));
    expect(expectedStrokes(3, "green")).toBeLessThan(expectedStrokes(15, "green"));
  });
});

describe("simulateHole", () => {
  it("is deterministic for a given seed and varies across seeds", () => {
    const hole = getHole("kft-simmons-18");
    const am = getPreset("18hdcp");
    const pro = TOUR_BASELINES.kft;

    const a = simulateHole(hole, am, pro, 205, 100);
    const b = simulateHole(hole, am, pro, 205, 100);
    const c = simulateHole(hole, am, pro, 404, 100);

    expect(a.amateur.avgScore).toBe(b.amateur.avgScore);
    expect(a.pro.avgScore).toBe(b.pro.avgScore);
    expect(a.separation).toEqual(b.separation);
    expect(a.amateur.plays[0]!.shots[0]!.carryPoint).toEqual(b.amateur.plays[0]!.shots[0]!.carryPoint);
    expect(a.amateur.plays[0]!.shots[0]!.carryPoint).not.toEqual(c.amateur.plays[0]!.shots[0]!.carryPoint);
  });

  it("separates strokes across all 6 holes with coherent category sum", () => {
    const am = getPreset("18hdcp");
    const pro = TOUR_BASELINES.pga;

    for (const hole of HOLES) {
      const report = simulateHole(hole, am, pro, 205, 100);
      expect(report.amateur.plays).toHaveLength(100);
      expect(report.pro.plays).toHaveLength(100);
      // 18-hdcp should average higher score than PGA Tour Pro on every tour hole
      expect(report.amateur.avgScore).toBeGreaterThan(report.pro.avgScore);
      expect(report.separation.total).toBeGreaterThan(0);

      // Tee-to-green + putting categories sum to total stroke gap (within rounding)
      const catSum =
        report.separation.ott +
        report.separation.app +
        report.separation.arg +
        report.separation.putt;
      expect(Math.abs(catSum - report.separation.total)).toBeLessThan(0.05);
      expect(report.takeaway.length).toBeGreaterThan(20);
    }
  });
});
