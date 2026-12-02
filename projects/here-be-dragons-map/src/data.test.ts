import { describe, expect, it } from "vitest";
import { byState, load, metroVariety, tally, within, type FinderFile } from "./data.ts";

const file: FinderFile = {
  fetchedAt: "2026-12-02T00:00:00Z",
  source: "test",
  radiusMiles: 50,
  maxPerMetro: 300,
  categories: { beer: ["Dragons Milk", "DM Crimson Keep", "Full Circle"], spirits: ["Knickerbocker Gin"] },
  metros: [
    { name: "St. Petersburg", state: "FL", lat: 27.77, lng: -82.64, found: 2, capped: false },
    { name: "Nashville", state: "TN", lat: 36.16, lng: -86.78, found: 1, capped: false },
    { name: "Fargo", state: "ND", lat: 46.88, lng: -96.79, found: 0, capped: false },
  ],
  stores: [
    ["PUBLIX SUPER MARKET", "250 3RD ST S", "SAINT PETERSBURG", "FL", 27.769, -82.637, 0, ["Dragons Milk", "DM Crimson Keep", "Full Circle"]],
    ["VOODOO BREWING CO.", "1 MAIN ST", "ST. PETERSBURG", "FL", 27.8, -82.65, 1, ["DM Crimson Keep", "Knickerbocker Gin"]],
    ["MIDTOWN CORKDORKS", "2 WEST END", "NASHVILLE", "TN", 36.15, -86.8, 0, ["Dragons Milk"]],
  ],
};
const data = load(file);

describe("load", () => {
  it("labels products and orders Dragon's Milk first, original on top", () => {
    expect(data.products.map((p) => [p.label, p.family])).toEqual([
      ["Dragon's Milk", "dm"],
      ["Crimson Keep", "dm"],
      ["Full Circle", "beer"],
      ["Knickerbocker Gin", "spirits"],
    ]);
    expect(data.stores[0]).toMatchObject({ name: "Publix Super Market", city: "Saint Petersburg", onPremise: false });
    expect(data.stores[1]?.onPremise).toBe(true);
  });
});

describe("tally", () => {
  it("counts stores per product with the nearest one", () => {
    const t = tally(data.stores, data.products, { lat: 27.8, lng: -82.65 });
    const crimson = t.find((r) => r.product.label === "Crimson Keep");
    expect(crimson?.stores).toBe(2);
    expect(crimson?.nearest?.store.name).toBe("Voodoo Brewing Co.");
    expect(t.find((r) => r.product.original)?.states).toEqual(["FL", "TN"]);
  });
});

describe("within", () => {
  it("keeps stores inside the radius, nearest first", () => {
    expect(within(data.stores, { lat: 36.16, lng: -86.78 }, 25).map((s) => s.name)).toEqual(["Midtown Corkdorks"]);
  });
});

describe("metroVariety", () => {
  it("ranks metros by distinct Dragon's Milk beers and flags original-only towns", () => {
    const v = metroVariety(data);
    expect(v.map((m) => [m.name, m.dragons, m.onlyOriginal])).toEqual([
      ["St. Petersburg", 2, false],
      ["Nashville", 1, true],
      ["Fargo", 0, false],
    ]);
  });
});

describe("byState", () => {
  it("summarises stores and variants per state", () => {
    expect(byState(data.stores)).toEqual([
      { state: "FL", stores: 2, dragons: 2 },
      { state: "TN", stores: 1, dragons: 1 },
    ]);
  });
});
