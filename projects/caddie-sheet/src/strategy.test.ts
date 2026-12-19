import { describe, expect, it } from "vitest";
import { defaultBags } from "./bag.ts";
import { buildSampleCourse } from "./sample.ts";
import { computePlaysLike, pickClub, planHole, summarizeRound } from "./strategy.ts";
import type { HoleData } from "./types.ts";

describe("caddie strategy engine", () => {
  const [dan] = defaultBags();

  it("applies 1 yd per 3 ft elevation change and altitude adjustment", () => {
    expect(computePlaysLike(150, 15, 0)).toEqual({
      playsLikeYards: 155,
      elevationDeltaYards: 5,
      altitudeDeltaYards: 0,
    });
    expect(computePlaysLike(200, -12, 5000)).toEqual({
      playsLikeYards: 176,
      elevationDeltaYards: -4,
      altitudeDeltaYards: -20,
    });
  });

  it("picks the closest carry club and favors longer when front trouble exists", () => {
    // Dan's real Stock Yardage bag: 6I = 135, 7I = 126, 9I = 122, 8I = 113
    const neutral = pickClub(dan!.clubs, 130);
    expect(neutral.short).toBe("7I");

    const cautious = pickClub(dan!.clubs, 130, { preferLonger: true });
    expect(cautious.short).toBe("6I");
  });

  it("clubs down off the tee when driver lands in water", () => {
    const fullBag = {
      id: "test",
      name: "Test",
      gender: "M" as const,
      handicapIndex: 18,
      clubs: [
        { id: "driver", label: "Driver", short: "Dr", carry: 215, teeCarry: 215, offTee: true },
        { id: "5w", label: "5 Wood", short: "5W", carry: 185, teeCarry: 192, offTee: true },
        { id: "6i", label: "6 Iron", short: "6I", carry: 160, offTee: true },
        { id: "pw", label: "Pitching Wedge", short: "PW", carry: 105, offTee: true },
      ],
    };
    const hole: HoleData = {
      hole: 5,
      par: 4,
      yards: 350,
      strokeIndex: 7,
      hazards: [{ kind: "water", side: "right", reachYards: 205, carryYards: 235 }],
    };
    const plan = planHole(hole, fullBag, 0);
    // Dr (215) and 5W (192 + rollout) reach water at 205, so engine picks 6I (160) to stay safely short.
    expect(plan.steps[0]!.club.short).toBe("6I");
    expect(plan.steps[0]!.note).toMatch(/short of water/i);
    expect(plan.steps[1]!.label).toBe("Approach");
  });

  it("plans a full 18-hole sample course and summarizes club frequency", () => {
    const course = buildSampleCourse("White", 24);
    const plans = course.holes.map((h) => planHole(h, dan!, course.altitudeFeet));
    const summary = summarizeRound(plans, course);

    expect(plans).toHaveLength(18);
    expect(summary.totalPar).toBe(72);
    expect(summary.totalYards).toBeGreaterThan(5500);
    expect(summary.clubUsage.length).toBeGreaterThanOrEqual(2);
    expect(summary.toughestHoles[0]!.hole.strokeIndex).toBe(1);
  });
});
