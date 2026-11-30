import type { Tee } from "./tees.ts";
import { teeSlope } from "./tees.ts";

/** Harpeth Valley Golf Center (18 holes, par 27) is where Dan and Misty play now: 2,200 yards. */
export const HOME_YARDS = 2200;
export const LONG_YARDS = 6000;
export const STEP_UP_MAX = 4500;
const SLOPE_EASY = 55;
const SLOPE_HARD = 130;

export interface Score {
  total: number;
  yardPts: number;
  slopePts: number;
  stepPts: number;
  shortest: Tee;
  /** The shortest tee's yardage scaled to 18 holes. */
  shortest18: number;
  slope: number | null;
  next: Tee | null;
  stepUps: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Beginner-friendly score, 0–100: 60 for the shortest full-round tee (2,200 yards full, 6,000 none),
 * 25 for that tee's slope (55 full, 130 none; unknown gets half), 15 for room to step back
 * (distinct longer tees up to 4,500 yards: one gets 8, two or more get 15).
 */
export function beginnerScore(tees: Tee[], holes: number | null): Score | null {
  if (!tees.length) return null;
  const scale = holes && holes > 0 && holes < 18 ? 18 / holes : 1;
  const sorted = [...tees].sort((a, b) => a.yards - b.yards);
  const shortest = sorted[0]!;
  const shortest18 = Math.round(shortest.yards * scale);
  const slope = teeSlope(shortest);
  const yardPts = 60 * clamp01((LONG_YARDS - shortest18) / (LONG_YARDS - HOME_YARDS));
  const slopePts = slope == null ? 12.5 : 25 * clamp01((SLOPE_HARD - slope) / (SLOPE_HARD - SLOPE_EASY));
  const steps = new Set(
    sorted.map((t) => Math.round(t.yards * scale)).filter((y) => y >= shortest18 + 150 && y <= STEP_UP_MAX),
  );
  const stepPts = steps.size >= 2 ? 15 : steps.size === 1 ? 8 : 0;
  const next = sorted.find((t) => t.yards >= shortest.yards + 150 / scale) ?? null;
  return {
    total: Math.round(yardPts + slopePts + stepPts),
    yardPts,
    slopePts,
    stepPts,
    shortest,
    shortest18,
    slope,
    next,
    stepUps: steps.size,
  };
}
