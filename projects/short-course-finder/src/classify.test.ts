import { describe, expect, it } from "vitest";
import { classifyFromHoles, dedupeCandidates, formatCost, matchesShortCourseName } from "./classify.ts";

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
});
