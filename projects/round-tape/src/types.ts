export type ClubId =
  | "driver"
  | "3w"
  | "5w"
  | "hybrid"
  | "4i"
  | "5i"
  | "6i"
  | "7i"
  | "8i"
  | "9i"
  | "pw"
  | "gw"
  | "sw"
  | "lw"
  | "putter";

export const CLUB_ORDER: readonly ClubId[] = [
  "driver",
  "3w",
  "5w",
  "hybrid",
  "4i",
  "5i",
  "6i",
  "7i",
  "8i",
  "9i",
  "pw",
  "gw",
  "sw",
  "lw",
  "putter",
];

/** Clubs shown in the quick-tag bar (skips putter by default per on-course full-shot flow). */
export const FULL_SHOT_CLUBS: readonly ClubId[] = CLUB_ORDER.filter((c) => c !== "putter");

export const CLUB_SHORT: Record<ClubId, string> = {
  driver: "DR",
  "3w": "3W",
  "5w": "5W",
  hybrid: "HY",
  "4i": "4I",
  "5i": "5I",
  "6i": "6I",
  "7i": "7I",
  "8i": "8I",
  "9i": "9I",
  pw: "PW",
  gw: "GW",
  sw: "SW",
  lw: "LW",
  putter: "PT",
};

export const CLUB_LABEL: Record<ClubId, string> = {
  driver: "Driver",
  "3w": "3 Wood",
  "5w": "5 Wood",
  hybrid: "Hybrid",
  "4i": "4 Iron",
  "5i": "5 Iron",
  "6i": "6 Iron",
  "7i": "7 Iron",
  "8i": "8 Iron",
  "9i": "9 Iron",
  pw: "Pitching Wedge",
  gw: "Gap Wedge",
  sw: "Sand Wedge",
  lw: "Lob Wedge",
  putter: "Putter",
};

export type MissTag =
  | "pure"
  | "slice"
  | "push"
  | "pull"
  | "hook"
  | "thin"
  | "fat"
  | "short"
  | "long"
  | "penalty";

export const MISS_TAGS: readonly MissTag[] = [
  "pure",
  "slice",
  "push",
  "pull",
  "hook",
  "thin",
  "fat",
  "short",
  "long",
  "penalty",
];

export const MISS_LABEL: Record<MissTag, string> = {
  pure: "Pure",
  slice: "Slice / Leak R",
  push: "Push R",
  pull: "Pull L",
  hook: "Hook L",
  thin: "Thin",
  fat: "Fat / Chunk",
  short: "Short",
  long: "Long",
  penalty: "Penalty",
};

export const MISS_SHORT: Record<MissTag, string> = {
  pure: "Pure",
  slice: "Slice R",
  push: "Push R",
  pull: "Pull L",
  hook: "Hook L",
  thin: "Thin",
  fat: "Fat",
  short: "Short",
  long: "Long",
  penalty: "Penalty",
};

export interface GpsFix {
  lat: number;
  lng: number;
  accuracyM: number;
  capturedAt: string;
}

export type ShotKind = "voice" | "video" | "note";

export interface ShotRecord {
  id: string;
  hole: number;
  shotOnHole: number;
  timestamp: string;
  kind: ShotKind;
  durationMs?: number;
  mediaFile?: string;
  mediaType?: string;
  mediaSize?: number;
  gps?: GpsFix;
  transcript: string;
  club?: ClubId;
  miss?: MissTag;
  yardage?: number;
}

export interface RoundRecord {
  schema: "round-tape/v1";
  id: string;
  course: string;
  tees: string;
  date: string;
  holesPlayed: 9 | 18;
  pars: number[];
  scores: (number | null)[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  shots: ShotRecord[];
}

export interface ScorecardHole {
  hole: number;
  par?: number;
  score?: number;
  putts?: number;
  gir?: boolean;
  fir?: boolean;
  penalties?: number;
}

export interface ScorecardImport {
  source: string;
  course?: string;
  date?: string;
  tees?: string;
  holes: ScorecardHole[];
}

export interface HoleTimeline {
  hole: number;
  par: number;
  score: number | null;
  toPar: number | null;
  putts: number | null;
  gir: boolean | null;
  fir: boolean | null;
  penalties: number;
  isBlowup: boolean;
  blowupReason: string | null;
  shots: ShotRecord[];
}

export interface ClubBreakdown {
  club: ClubId;
  shots: number;
  pureCount: number;
  missCount: number;
  penaltyCount: number;
  misses: Partial<Record<MissTag, number>>;
  dominantMiss: MissTag | null;
}

export interface BlowupHole {
  hole: number;
  par: number;
  score: number | null;
  overPar: number | null;
  taxAboveDouble: number;
  shotCount: number;
  summary: string;
}

export interface BlowupSummary {
  holes: BlowupHole[];
  totalOverPar: number;
  taxAboveDouble: number;
  scoreIfCappedAtDouble: number | null;
}

export interface FocusRecommendation {
  title: string;
  evidence: string;
  drill: string;
}

export interface RoundWrapUp {
  course: string;
  tees: string;
  date: string;
  holesPlayed: 9 | 18;
  scorecardSource: string | null;
  totalShots: number;
  voiceCount: number;
  videoCount: number;
  noteCount: number;
  scoredHoles: number;
  totalPar: number;
  totalScore: number | null;
  toPar: number | null;
  totalPutts: number | null;
  girHit: number | null;
  girOf: number | null;
  pureRate: number | null;
  penaltyCount: number;
  holes: HoleTimeline[];
  clubBreakdowns: ClubBreakdown[];
  blowupTax: BlowupSummary;
  sessionFocus: FocusRecommendation[];
  golfRoundSnippet: string;
}
