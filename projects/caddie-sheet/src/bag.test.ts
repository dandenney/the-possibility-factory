import { describe, expect, it } from "vitest";
import { defaultBags, driverCarryOf, parseStockYardageJson } from "./bag.ts";

describe("bag & Stock Yardage import", () => {
  it("computes driver carry from default bags", () => {
    const [dan, misty] = defaultBags();
    expect(driverCarryOf(dan!)).toBe(215);
    expect(driverCarryOf(misty!)).toBe(165);
  });

  it("parses a Stock Yardage v1 JSON export", () => {
    const sampleExport = JSON.stringify({
      format: "stock-yardage",
      version: 1,
      exportedAt: "2026-12-17T00:00:00.000Z",
      goodShots: 5,
      players: [
        {
          id: "dan",
          name: "Dan",
          card: [
            { id: "driver", label: "Driver", short: "Dr", carry: { tee: { low: 205, typical: 222, high: 235, n: 5 } } },
            { id: "7i", label: "7 Iron", short: "7i", carry: { ground: { low: 138, typical: 146, high: 152, n: 5 } } },
            { id: "pw", label: "Pitching Wedge", short: "PW", carry: { ground: { low: 98, typical: 105, high: 112, n: 5 } } },
          ],
        },
      ],
      shots: [],
    });

    const bags = parseStockYardageJson(sampleExport);
    expect(bags).toHaveLength(1);
    expect(bags[0]!.name).toBe("Dan");
    expect(bags[0]!.clubs.map((c) => [c.short, c.carry])).toEqual([
      ["Dr", 222],
      ["7i", 146],
      ["PW", 105],
    ]);
  });

  it("rejects non-Stock-Yardage JSON", () => {
    expect(() => parseStockYardageJson('{"format":"other","version":1}')).toThrow(/Stock Yardage/);
  });
});
