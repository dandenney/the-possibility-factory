import { describe, expect, it } from "vitest";
import {
  AMATEUR_PRESETS,
  decodeHash,
  encodeHash,
  getPreset,
  importSkyTrakCsv,
  importStockYardageJson,
  normalizeClubKey,
} from "./bag.ts";

describe("default preset (Dan's Bag)", () => {
  it("starts with Dan's real Ball Flight numbers as the default preset", () => {
    const dan = getPreset("dan");
    expect(AMATEUR_PRESETS[0]!.id).toBe("dan");
    expect(dan.clubs.find((c) => c.id === "6i")?.carry).toBe(135);
    expect(dan.clubs.find((c) => c.id === "9i")?.carry).toBe(122);
    expect(dan.clubs.find((c) => c.id === "driver")?.carry).toBe(172);
  });
});

describe("normalizeClubKey", () => {
  it("normalizes SkyTrak screen labels and Stock Yardage keys", () => {
    expect(normalizeClubKey("DRIVER")).toBe("driver");
    expect(normalizeClubKey("6 IRON")).toBe("6i");
    expect(normalizeClubKey("7-iron")).toBe("7i");
    expect(normalizeClubKey("3 Wood")).toBe("3w");
    expect(normalizeClubKey("4 Hybrid")).toBe("hybrid");
    expect(normalizeClubKey("PW")).toBe("pw");
    expect(normalizeClubKey("Sand Wedge")).toBe("sw");
    expect(normalizeClubKey("unknown club")).toBeUndefined();
  });
});

describe("importStockYardageJson", () => {
  it("imports players, selects tee carry for woods and ground carry for irons, and derives depth spread", () => {
    const sample = JSON.stringify({
      format: "stock-yardage",
      version: 1,
      exportedAt: "2026-12-01T00:00:00Z",
      goodShots: 5,
      players: [
        {
          id: "dan",
          name: "Dan",
          card: [
            {
              id: "dr",
              label: "Driver",
              short: "DR",
              site: "driver",
              carry: { tee: { low: 198, typical: 220, high: 238, n: 5 } },
            },
            {
              id: "7i",
              label: "7 Iron",
              short: "7i",
              site: "7i",
              carry: {
                tee: { low: 138, typical: 145, high: 152, n: 5 },
                ground: { low: 126, typical: 138, high: 148, n: 5 },
              },
            },
            {
              id: "9i",
              label: "9 Iron",
              short: "9i",
              site: "9i",
              carry: { ground: { low: 108, typical: 118, high: 126, n: 4 } },
            },
            {
              id: "pw",
              label: "Pitching Wedge",
              short: "PW",
              site: "pw",
              carry: { ground: { low: 92, typical: 100, high: 108, n: 3 } },
            },
          ],
        },
      ],
      shots: [],
    });

    const res = importStockYardageJson(sample);
    expect(res.players).toHaveLength(1);
    const dan = res.players[0]!;
    expect(dan.name).toBe("Dan");
    expect(dan.importedCount).toBe(4);
    const dr = dan.bag.clubs.find((c) => c.id === "driver")!;
    const i7 = dan.bag.clubs.find((c) => c.id === "7i")!;
    expect(dr.carry).toBe(220);
    expect(dr.depthSpread).toBe(20);
    expect(i7.carry).toBe(138); // prefers ground carry for irons
    expect(i7.depthSpread).toBe(11);
  });

  it("rejects non-stock-yardage JSON", () => {
    expect(() => importStockYardageJson(`{"format":"other"}`)).toThrow(/Stock Yardage/);
    expect(() => importStockYardageJson("not json")).toThrow(/JSON/);
  });
});

describe("importSkyTrakCsv", () => {
  it("parses SkyTrak CSV shots, filters mishits by smash/launch, and merges with fallback bag", () => {
    const csv = [
      "shot,club,total,carry,offline,launch_angle,back_spin,descent_angle,max_height,smash_factor",
      "1,9i,85,76,31,17,8520,30,8,1.03",
      "2,9i,129,121,-10,21,4557,39,17,1.30",
      "3,9i,130,114,-19,16,4478,31,12,1.29",
      "4,9i,129,117,-9,17,4998,34,13,1.29",
      "5,9i,132,123,6,18,4700,36,14,1.31",
    ].join("\n");

    const res = importSkyTrakCsv(csv, AMATEUR_PRESETS[0]!);
    expect(res.importedClubs).toBe(1);
    expect(res.totalShots).toBe(5);
    expect(res.solidShots).toBe(4);

    const i9 = res.bag.clubs.find((c) => c.id === "9i")!;
    expect(i9.source).toBe("skytrak");
    expect(i9.carry).toBe(119); // median of [114, 117, 121, 123] = 119
    expect(i9.mishitRate).toBeCloseTo(0.2, 2); // 1 of 5 shots had smash < 1.2
    expect(i9.lateralSpread).toBeGreaterThan(8);
    // Fallback driver still present so full holes stay playable
    expect(res.bag.clubs.find((c) => c.id === "driver")?.source).toBe("preset");
  });

  it("throws when required columns are missing", () => {
    expect(() => importSkyTrakCsv("foo,bar\n1,2")).toThrow(/club.*carry/i);
  });
});

describe("URL hash round-trip", () => {
  it("encodes and decodes hole, preset, tour, and seed", () => {
    const encoded = encodeHash({ hole: "sawgrass-17", preset: "10hdcp", tour: "kft", seed: 999 });
    expect(decodeHash(encoded)).toEqual({
      hole: "sawgrass-17",
      preset: "10hdcp",
      tour: "kft",
      seed: 999,
    });
  });
});
