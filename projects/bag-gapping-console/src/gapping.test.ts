import { describe, expect, it } from "vitest";
import {
  analyzeBag,
  BAG_PRESETS,
  classifyGap,
  cloneClubs,
  decodeBagHash,
  effectiveCarry,
  effectiveLoft,
  encodeBagHash,
  importStockYardageJson,
} from "./gapping";

describe("gapping carry math", () => {
  it("applies loft trim at 2.5 yds per degree (stronger loft adds carry)", () => {
    const bag = cloneClubs(BAG_PRESETS[0]!.clubs);
    const sevenIron = bag.find((c) => c.id === "7i")!;
    expect(effectiveCarry(sevenIron, "turf")).toBe(143);
    expect(effectiveCarry({ ...sevenIron, loftTrim: -2 }, "turf")).toBe(148);
    expect(effectiveCarry({ ...sevenIron, loftTrim: 2 }, "turf")).toBe(138);
    expect(effectiveLoft({ ...sevenIron, loftTrim: -1.5 })).toBe(29.5);
  });

  it("applies tee bonus for non-driver clubs in tee mode", () => {
    const bag = cloneClubs(BAG_PRESETS[0]!.clubs);
    const threeWood = bag.find((c) => c.id === "3w")!;
    const driver = bag.find((c) => c.id === "driver")!;
    expect(effectiveCarry(threeWood, "tee") - effectiveCarry(threeWood, "turf")).toBe(threeWood.teeBonus);
    expect(effectiveCarry(driver, "tee")).toBe(effectiveCarry(driver, "turf"));
  });
});

describe("gap classification", () => {
  it("classifies standard iron/wedge gaps", () => {
    expect(classifyGap(3, false)).toBe("overlap");
    expect(classifyGap(8, false)).toBe("tight");
    expect(classifyGap(12, false)).toBe("good");
    expect(classifyGap(18, false)).toBe("stretch");
    expect(classifyGap(24, false)).toBe("dead");
  });

  it("allows a wider target window for driver-to-next-club gaps", () => {
    expect(classifyGap(24, true)).toBe("good");
    expect(classifyGap(32, true)).toBe("stretch");
    expect(classifyGap(42, true)).toBe("dead");
  });
});

describe("bag analysis", () => {
  it("flags the classic 3W-to-5I dead zone in the Mid-Handicap 11 preset", () => {
    const preset = BAG_PRESETS.find((p) => p.id === "mid-handicap")!;
    const diag = analyzeBag(preset.clubs, "turf");
    expect(diag.deadZones.length).toBe(1);
    expect(diag.deadZones[0]!.fromShort).toBe("3W");
    expect(diag.deadZones[0]!.toShort).toBe("5I");
    expect(diag.suggestion).toContain("5W");
  });

  it("scores the Dialed 14 preset at 100 with zero dead zones or overlaps", () => {
    const preset = BAG_PRESETS.find((p) => p.id === "tour-14")!;
    const diag = analyzeBag(preset.clubs, "turf");
    expect(diag.deadZones.length).toBe(0);
    expect(diag.overlaps.length).toBe(0);
    expect(diag.score).toBe(100);
    expect(diag.totalWithPutter).toBe(14);
    expect(diag.overUsgaLimit).toBe(false);
  });

  it("flags the 5W/4H overlap in the Wedge Heavy preset", () => {
    const preset = BAG_PRESETS.find((p) => p.id === "wedge-heavy")!;
    const diag = analyzeBag(preset.clubs, "turf");
    expect(diag.overlaps.length).toBe(1);
    expect(diag.overlaps[0]!.fromShort).toBe("5W");
    expect(diag.overlaps[0]!.toShort).toBe("4H");
  });
});

describe("URL hash serialization", () => {
  it("round-trips club yardages, loft trims, active flags, and lie mode", () => {
    const bag = cloneClubs(BAG_PRESETS[0]!.clubs);
    bag[1]!.loftTrim = -1.5;
    bag[2]!.active = true;
    bag[2]!.carry = 184;

    const hash = encodeBagHash(bag, "tee");
    const decoded = decodeBagHash(`#${hash}`);
    expect(decoded).not.toBeNull();
    expect(decoded!.lie).toBe("tee");
    expect(decoded!.clubs[1]!.loftTrim).toBe(-1.5);
    expect(decoded!.clubs[2]!.active).toBe(true);
    expect(decoded!.clubs[2]!.carry).toBe(184);
  });

  it("returns null on empty or malformed hashes", () => {
    expect(decodeBagHash("")).toBeNull();
    expect(decodeBagHash("#foo=bar")).toBeNull();
  });
});

describe("Stock Yardage JSON import", () => {
  it("computes median carry of last 5 good shots per club", () => {
    const sample = JSON.stringify({
      format: "stock-yardage",
      version: 1,
      players: [
        {
          id: "dan",
          name: "Dan",
          clubs: [
            { id: "driver", label: "Driver", short: "DR", site: "driver" },
            { id: "7i", label: "7 Iron", short: "7I", site: "7i" },
          ],
        },
      ],
      shots: [
        { playerId: "dan", clubId: "driver", carry: 215, good: true, at: "2026-10-01T10:00:00Z" },
        { playerId: "dan", clubId: "driver", carry: 225, good: true, at: "2026-10-02T10:00:00Z" },
        { playerId: "dan", clubId: "driver", carry: 230, good: true, at: "2026-10-03T10:00:00Z" },
        { playerId: "dan", clubId: "driver", carry: 120, good: false, at: "2026-10-04T10:00:00Z" },
        { playerId: "dan", clubId: "7i", carry: 145, good: true, at: "2026-10-01T10:00:00Z" },
        { playerId: "dan", clubId: "7i", carry: 149, good: true, at: "2026-10-02T10:00:00Z" },
        { playerId: "dan", clubId: "7i", carry: 151, good: true, at: "2026-10-03T10:00:00Z" },
      ],
    });

    const res = importStockYardageJson(sample);
    expect(res.playerName).toBe("Dan");
    expect(res.matchedCount).toBe(2);
    expect(res.clubs.find((c) => c.id === "driver")!.carry).toBe(225);
    expect(res.clubs.find((c) => c.id === "driver")!.active).toBe(true);
    expect(res.clubs.find((c) => c.id === "7i")!.carry).toBe(149);
    expect(res.clubs.find((c) => c.id === "9i")!.active).toBe(false);
  });

  it("throws a clear error for non-Stock-Yardage JSON", () => {
    expect(() => importStockYardageJson('{"hello":"world"}')).toThrow(/Stock Yardage/);
  });
});
