export type Gender = "M" | "F";

export interface BagClub {
  id: string;
  label: string;
  short: string;
  /** Typical carry distance in yards. */
  carry: number;
  /** Optional tee-only carry (e.g. Driver, 3W) when distinct from ground carry. */
  teeCarry?: number;
  /** True if this club can be hit off the tee (default true for all full clubs). */
  offTee?: boolean;
}

export interface PlayerBag {
  id: string;
  name: string;
  gender: Gender;
  handicapIndex: number | null;
  clubs: BagClub[];
  sourceNote?: string;
}

export interface CourseSearchResult {
  courseId: string | number;
  name: string;
  city?: string;
  state?: string;
  country?: string;
  access?: string;
  holes?: number;
  hasGeometry?: boolean;
}

export interface TeeOption {
  name: string;
  gender?: Gender;
  par?: number;
  yards?: number;
  rating?: number;
  slope?: number;
}

export interface TeeRecommendation {
  tee: string;
  gender?: Gender;
  reason?: string;
}

export interface HoleHazard {
  kind: "water" | "bunker" | "penalty" | "other";
  side?: "left" | "right" | "center" | "front" | "back";
  reachYards: number;
  carryYards: number;
  penaltyColor?: string;
}

export interface GreenSlopeInfo {
  slopePercent?: number;
  fallDirection?: string;
  hint?: string;
  tierHint?: string;
}

export interface HoleCoverage {
  elevation?: boolean;
  green?: boolean;
  bunkers?: number;
  water?: number;
}

export interface HoleData {
  hole: number;
  par: number;
  yards: number;
  strokeIndex?: number;
  strokesReceived?: number;
  /** Net elevation change from tee to green center in feet (+ uphill, - downhill). */
  elevationNetFeet?: number;
  greenDepthYards?: number;
  greenSlope?: GreenSlopeInfo;
  hazards: HoleHazard[];
  coverage?: HoleCoverage;
  enriched?: boolean;
}

export interface CourseBundle {
  source: "sample" | "golfkit";
  courseId: string | number;
  name: string;
  location: string;
  access?: string;
  altitudeFeet?: number;
  tee: TeeOption;
  courseHandicap?: number;
  playingHandicap?: number;
  recommendedTee?: TeeRecommendation;
  holes: HoleData[];
  termsNote?: string;
}

export interface ShotStep {
  label: "Tee" | "Layup" | "Approach" | "2nd";
  club: BagClub;
  targetYards: number;
  remainingYards: number;
  note?: string;
}

export interface HolePlan {
  hole: HoleData;
  playsLikeYards: number;
  elevationDeltaYards: number;
  altitudeDeltaYards: number;
  steps: ShotStep[];
  hazardAlerts: string[];
  greenNote?: string;
  caddieCall: string;
  dangerLevel: "green" | "caution" | "danger";
}

export interface ClubFrequency {
  club: BagClub;
  count: number;
  holes: number[];
}

export interface RoundSummary {
  totalPar: number;
  totalYards: number;
  totalPlaysLike: number;
  totalStrokes: number;
  clubUsage: ClubFrequency[];
  toughestHoles: HolePlan[];
}
