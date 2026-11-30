import { describe, expect, it } from "vitest";
import { isExcludedType, isPar3Course, typeLabel } from "./courses.ts";
import { extrasText, monthMask, monthsText } from "./extras.ts";
import { estHours, isReachable, reach } from "./geo.ts";
import { autoPlan, layoutDays, orderStops, whyNot, type Stop } from "./plan.ts";
import { beginnerScore } from "./score.ts";
import { normalizeTees } from "./tees.ts";

const longleafTees = normalizeTees([
  { tee_name: "Right Start", gender: "Female", slope: 83, par: 72, yardage: 2423 },
  { tee_name: "Right Start", gender: "Male", slope: 80, par: 72, yardage: 2423 },
  { tee_name: "I", gender: "Male", slope: 91, par: 72, yardage: 3100 },
  { tee_name: "I", gender: "Female", slope: 99, par: 72, yardage: 3100 },
  { tee_name: "II/I", gender: "Male", slope: 92, par: 72, yardage: 3396 },
  { tee_name: "II", gender: "Male", slope: 95, par: 72, yardage: 3689 },
  { tee_name: "VII", gender: "Male", slope: 132, par: 72, yardage: 6684 },
]);

describe("course labels", () => {
  it("drops only explicit private and military labels", () => {
    expect(isExcludedType("Private")).toBe(true);
    expect(isExcludedType("private")).toBe(true);
    expect(isExcludedType("Private/Community")).toBe(true);
    expect(isExcludedType("military")).toBe(true);
    expect(isExcludedType("Semi-Private")).toBe(false);
    expect(isExcludedType("Private/Resort")).toBe(false);
    expect(isExcludedType("")).toBe(false);
    expect(isExcludedType("public/municipal")).toBe(false);
  });
  it("normalizes casing and spots par-3 courses", () => {
    expect(typeLabel("semi-private")).toBe("Semi-Private");
    expect(typeLabel("public/municipal")).toBe("Public/Municipal");
    expect(isPar3Course({ holes: 18, par: 27 })).toBe(true);
    expect(isPar3Course({ holes: 18, par: 72 })).toBe(false);
  });
});

describe("beginnerScore", () => {
  it("passes the Longleaf test: judged on its 2,423-yard Right Start tees, not 6,684", () => {
    const s = beginnerScore(longleafTees, 18)!;
    expect(s.shortest.yards).toBe(2423);
    expect(s.slope).toBe(81.5);
    expect(s.next?.yards).toBe(3100);
    expect(s.stepUps).toBe(3);
    expect(s.total).toBe(88);
  });
  it("merges men's and women's ratings for the same tee", () => {
    expect(longleafTees.filter((t) => t.name === "Right Start")).toHaveLength(1);
  });
  it("scales 9-hole yardage to 18 and handles missing slope", () => {
    const s = beginnerScore(normalizeTees([{ tee_name: "Red", yardage: 1500 }]), 9)!;
    expect(s.shortest18).toBe(3000);
    expect(s.slopePts).toBe(12.5);
  });
  it("returns null without tees", () => {
    expect(beginnerScore([], 18)).toBeNull();
  });
});

const STPETE = { lat: 27.7712, lng: -82.634 };
const MARTINSVILLE = { lat: 36.6915, lng: -79.8725 };
const NASHVILLE = { lat: 36.1627, lng: -86.7816 };
const LONGLEAF = { lat: 35.2056, lng: -79.419 };

describe("reach", () => {
  it("estimates St. Pete to Martinsville near OSRM's 13.7 hours", () => {
    expect(estHours(STPETE, MARTINSVILLE)).toBeGreaterThan(12.5);
    expect(estHours(STPETE, MARTINSVILLE)).toBeLessThan(15);
  });
  it("keeps Longleaf reachable on a 4-day, 5-hour trip and drops it for a 1-day dash", () => {
    const r = reach(STPETE, MARTINSVILLE, LONGLEAF);
    expect(isReachable(r, 4, 5)).toBe(true);
    expect(isReachable(r, 1, 5)).toBe(false);
  });
});

const stop = (id: string, lat: number, lng: number, score: number): Stop => ({ id, lat, lng, score });
const route = [
  stop("ocala", 29.19, -82.14, 70),
  stop("savannah", 32.08, -81.09, 60),
  stop("longleaf", LONGLEAF.lat, LONGLEAF.lng, 88),
  stop("jax", 30.33, -81.66, 50),
];
const rules = { days: 4, roundsPerDay: 1, hoursPerDay: 5 };

describe("planner", () => {
  it("orders stops along the trip", () => {
    expect(orderStops(STPETE, MARTINSVILLE, route).map((s) => s.id)).toEqual(["ocala", "jax", "savannah", "longleaf"]);
  });
  it("packs one round per day and puts the drive home on the last day", () => {
    const ordered = orderStops(STPETE, MARTINSVILLE, route);
    const layout = layoutDays(STPETE, MARTINSVILLE, ordered, rules);
    expect(layout.days.map((d) => d.stops.map((s) => s.id))).toEqual([["ocala"], ["jax"], ["savannah"], ["longleaf"]]);
    expect(layout.overDays).toBe(false);
    expect(layout.days.every((d) => d.drive <= 5 + 1e-9)).toBe(true);
  });
  it("splits long drives across days and flags plans that need more days", () => {
    const layout = layoutDays(NASHVILLE, NASHVILLE, [stop("longleaf", LONGLEAF.lat, LONGLEAF.lng, 88)], { days: 2, roundsPerDay: 1, hoursPerDay: 4 });
    expect(layout.days.length).toBeGreaterThan(2);
    expect(layout.overDays).toBe(true);
  });
  it("auto-plans the best-scoring courses that fit and explains a skipped one", () => {
    const pool = [...route, stop("far", 34.75, -86.59, 95)];
    const plan = autoPlan(STPETE, MARTINSVILLE, pool, rules);
    expect(plan).toHaveLength(4);
    expect(plan.map((s) => s.id)).toContain("longleaf");
    expect(plan.map((s) => s.id)).not.toContain("far");
    const [why] = whyNot(STPETE, MARTINSVILLE, plan, rules, [pool[4]!]);
    expect(why!.swap).toBeNull();
  });
});

describe("course extras", () => {
  it("names month runs, including ones that wrap the new year", () => {
    expect(monthsText(monthMask([4, 5, 6, 7, 8, 9, 10]))).toBe("Apr–Oct");
    expect(monthsText(monthMask([11, 12, 1, 2]))).toBe("Nov–Feb");
    expect(monthsText(monthMask([3, 4, 9, 10]))).toBe("Mar–Apr, Sep–Oct");
    expect(monthsText(monthMask([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBe("Year-round");
  });

  it("keeps unmapped courses quiet instead of claiming no water", () => {
    expect(extrasText({ water: 4, bunkers: 20, rating: null, reviews: null, bestMonths: 0xfff })).toBe(
      "4 water features mapped · 20 bunkers · Good year-round",
    );
    expect(extrasText({ water: null, bunkers: null, rating: 3.9, reviews: 295, bestMonths: null })).toBe("★ 3.9 (295 reviews)");
    expect(extrasText({ water: null, bunkers: null, rating: null, reviews: null, bestMonths: null })).toBeNull();
  });
});
