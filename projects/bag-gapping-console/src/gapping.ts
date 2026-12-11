export type ClubCategory = "wood" | "hybrid" | "iron" | "wedge";
export type LieMode = "turf" | "tee";
export type GapStatus = "overlap" | "tight" | "good" | "stretch" | "dead";

export interface ClubChannel {
  id: string;
  short: string;
  label: string;
  category: ClubCategory;
  baseLoft: number;
  /** Base carry in yards (turf carry for non-driver clubs, tee carry for driver) */
  carry: number;
  /** Loft adjustment in degrees (-2 to +2 in 0.5° steps). Negative = stronger = longer. */
  loftTrim: number;
  /** Extra carry yards when hitting off a tee */
  teeBonus: number;
  /** Whether the club is currently in the bag */
  active: boolean;
  /** Fader slider bounds for this club slot */
  minCarry: number;
  maxCarry: number;
}

export interface ClubGap {
  fromId: string;
  fromShort: string;
  toId: string;
  toShort: string;
  fromCarry: number;
  toCarry: number;
  delta: number;
  status: GapStatus;
  isDriverGap: boolean;
}

export interface BagDiagnosis {
  activeCount: number;
  totalWithPutter: number;
  overUsgaLimit: boolean;
  gaps: ClubGap[];
  averageGap: number;
  biggestGap: ClubGap | null;
  deadZones: ClubGap[];
  overlaps: ClubGap[];
  goodCount: number;
  score: number;
  headline: string;
  suggestion: string;
}

export interface BagPreset {
  id: string;
  name: string;
  tagline: string;
  lie: LieMode;
  clubs: ClubChannel[];
}

export const USGA_CLUB_LIMIT = 14;
export const YARDS_PER_DEGREE_LOFT = 2.5;

interface ChannelSpec {
  id: string;
  short: string;
  label: string;
  category: ClubCategory;
  baseLoft: number;
  teeBonus: number;
  minCarry: number;
  maxCarry: number;
}

const CHANNEL_SPECS: ChannelSpec[] = [
  { id: "driver", short: "DR", label: "Driver", category: "wood", baseLoft: 10.5, teeBonus: 0, minCarry: 150, maxCarry: 320 },
  { id: "3w", short: "3W", label: "3 Wood", category: "wood", baseLoft: 15, teeBonus: 8, minCarry: 130, maxCarry: 280 },
  { id: "5w", short: "5W", label: "5 Wood", category: "wood", baseLoft: 18, teeBonus: 7, minCarry: 120, maxCarry: 260 },
  { id: "4h", short: "4H", label: "4 Hybrid", category: "hybrid", baseLoft: 22, teeBonus: 5, minCarry: 110, maxCarry: 245 },
  { id: "5i", short: "5I", label: "5 Iron", category: "iron", baseLoft: 24, teeBonus: 4, minCarry: 100, maxCarry: 230 },
  { id: "6i", short: "6I", label: "6 Iron", category: "iron", baseLoft: 27, teeBonus: 3, minCarry: 90, maxCarry: 215 },
  { id: "7i", short: "7I", label: "7 Iron", category: "iron", baseLoft: 31, teeBonus: 3, minCarry: 80, maxCarry: 205 },
  { id: "8i", short: "8I", label: "8 Iron", category: "iron", baseLoft: 35, teeBonus: 2, minCarry: 70, maxCarry: 190 },
  { id: "9i", short: "9I", label: "9 Iron", category: "iron", baseLoft: 40, teeBonus: 2, minCarry: 65, maxCarry: 175 },
  { id: "pw", short: "PW", label: "Pitching Wedge", category: "wedge", baseLoft: 45, teeBonus: 1, minCarry: 60, maxCarry: 165 },
  { id: "gw", short: "GW", label: "Gap Wedge", category: "wedge", baseLoft: 50, teeBonus: 1, minCarry: 50, maxCarry: 150 },
  { id: "sw", short: "SW", label: "Sand Wedge", category: "wedge", baseLoft: 54, teeBonus: 1, minCarry: 40, maxCarry: 135 },
  { id: "lw", short: "LW", label: "Lob Wedge", category: "wedge", baseLoft: 58, teeBonus: 0, minCarry: 30, maxCarry: 120 },
];

function makeBag(
  overrides: Record<string, { carry: number; active: boolean; loftTrim?: number }>
): ClubChannel[] {
  return CHANNEL_SPECS.map((spec) => {
    const o = overrides[spec.id] ?? { carry: Math.round((spec.minCarry + spec.maxCarry) / 2), active: false };
    return {
      ...spec,
      carry: o.carry,
      active: o.active,
      loftTrim: o.loftTrim ?? 0,
    };
  });
}

export const BAG_PRESETS: BagPreset[] = [
  {
    id: "mid-handicap",
    name: "Mid-Handicap 11",
    tagline: "Classic 3W-to-5I dead zone ready to diagnose",
    lie: "turf",
    clubs: makeBag({
      driver: { carry: 226, active: true },
      "3w": { carry: 200, active: true },
      "5w": { carry: 186, active: false },
      "4h": { carry: 176, active: false },
      "5i": { carry: 166, active: true },
      "6i": { carry: 155, active: true },
      "7i": { carry: 143, active: true },
      "8i": { carry: 131, active: true },
      "9i": { carry: 118, active: true },
      pw: { carry: 106, active: true },
      gw: { carry: 94, active: true },
      sw: { carry: 80, active: true },
      lw: { carry: 66, active: false },
    }),
  },
  {
    id: "tour-14",
    name: "Dialed 14",
    tagline: "Tight 12-14 yd progression from 3W through LW",
    lie: "turf",
    clubs: makeBag({
      driver: { carry: 274, active: true },
      "3w": { carry: 248, active: true },
      "5w": { carry: 233, active: true },
      "4h": { carry: 218, active: true },
      "5i": { carry: 204, active: true },
      "6i": { carry: 191, active: true },
      "7i": { carry: 178, active: true },
      "8i": { carry: 165, active: true },
      "9i": { carry: 152, active: true },
      pw: { carry: 138, active: true },
      gw: { carry: 124, active: true },
      sw: { carry: 110, active: true },
      lw: { carry: 96, active: true },
    }),
  },
  {
    id: "wedge-heavy",
    name: "Wedge Heavy",
    tagline: "Four scoring wedges with a hybrid overlap up top",
    lie: "turf",
    clubs: makeBag({
      driver: { carry: 238, active: true },
      "3w": { carry: 210, active: true },
      "5w": { carry: 192, active: true },
      "4h": { carry: 188, active: true },
      "5i": { carry: 173, active: true },
      "6i": { carry: 161, active: true },
      "7i": { carry: 149, active: true },
      "8i": { carry: 137, active: true },
      "9i": { carry: 124, active: true },
      pw: { carry: 112, active: true },
      gw: { carry: 100, active: true },
      sw: { carry: 88, active: true },
      lw: { carry: 76, active: true },
    }),
  },
];

export function cloneClubs(clubs: ClubChannel[]): ClubChannel[] {
  return clubs.map((c) => ({ ...c }));
}

export function effectiveLoft(club: ClubChannel): number {
  return Number((club.baseLoft + club.loftTrim).toFixed(1));
}

export function effectiveCarry(club: ClubChannel, lie: LieMode): number {
  const loftDelta = Math.round(-club.loftTrim * YARDS_PER_DEGREE_LOFT);
  const lieDelta = lie === "tee" ? club.teeBonus : 0;
  return Math.max(20, Math.min(360, club.carry + loftDelta + lieDelta));
}

export function classifyGap(delta: number, isDriverGap: boolean): GapStatus {
  if (delta <= 5) return "overlap";
  if (isDriverGap) {
    if (delta <= 9) return "tight";
    if (delta <= 28) return "good";
    if (delta <= 38) return "stretch";
    return "dead";
  }
  if (delta <= 9) return "tight";
  if (delta <= 15) return "good";
  if (delta <= 20) return "stretch";
  return "dead";
}

export function analyzeBag(clubs: ClubChannel[], lie: LieMode): BagDiagnosis {
  const active = clubs.filter((c) => c.active);
  const activeCount = active.length;
  const totalWithPutter = activeCount + 1;
  const overUsgaLimit = totalWithPutter > USGA_CLUB_LIMIT;

  const gaps: ClubGap[] = [];
  for (let i = 0; i < active.length - 1; i++) {
    const from = active[i]!;
    const to = active[i + 1]!;
    const fromCarry = effectiveCarry(from, lie);
    const toCarry = effectiveCarry(to, lie);
    const delta = fromCarry - toCarry;
    const isDriverGap = from.id === "driver";
    gaps.push({
      fromId: from.id,
      fromShort: from.short,
      toId: to.id,
      toShort: to.short,
      fromCarry,
      toCarry,
      delta,
      status: classifyGap(delta, isDriverGap),
      isDriverGap,
    });
  }

  const nonDriverGaps = gaps.filter((g) => !g.isDriverGap);
  const pool = nonDriverGaps.length > 0 ? nonDriverGaps : gaps;
  const averageGap =
    pool.length > 0
      ? Number((pool.reduce((sum, g) => sum + g.delta, 0) / pool.length).toFixed(1))
      : 0;

  const biggestGap =
    pool.length > 0
      ? pool.reduce((best, g) => (g.delta > best.delta ? g : best), pool[0]!)
      : null;

  const deadZones = gaps.filter((g) => g.status === "dead");
  const overlaps = gaps.filter((g) => g.status === "overlap");
  const goodCount = gaps.filter((g) => g.status === "good").length;

  let score = 100;
  for (const g of gaps) {
    if (g.status === "dead") score -= 18;
    else if (g.status === "overlap") score -= 16;
    else if (g.status === "tight" || g.status === "stretch") score -= 6;
  }
  if (overUsgaLimit) score -= 10;
  if (activeCount < 2) score = 0;
  score = Math.max(0, Math.min(100, score));

  const { headline, suggestion } = buildDiagnosisCopy(clubs, gaps, deadZones, overlaps, overUsgaLimit);

  return {
    activeCount,
    totalWithPutter,
    overUsgaLimit,
    gaps,
    averageGap,
    biggestGap,
    deadZones,
    overlaps,
    goodCount,
    score,
    headline,
    suggestion,
  };
}

function buildDiagnosisCopy(
  allClubs: ClubChannel[],
  gaps: ClubGap[],
  deadZones: ClubGap[],
  overlaps: ClubGap[],
  overUsgaLimit: boolean
): { headline: string; suggestion: string } {
  if (gaps.length === 0) {
    return {
      headline: "Activate at least two clubs",
      suggestion: "Flip on two or more channels to measure yardage gaps.",
    };
  }

  if (deadZones.length > 0) {
    const worst = deadZones.reduce((a, b) => (b.delta > a.delta ? b : a), deadZones[0]!);
    const fromIdx = allClubs.findIndex((c) => c.id === worst.fromId);
    const toIdx = allClubs.findIndex((c) => c.id === worst.toId);
    const mutedBetween = allClubs.slice(fromIdx + 1, toIdx).filter((c) => !c.active);
    const hint =
      mutedBetween.length > 0
        ? `Flip on ${mutedBetween.map((c) => c.short).join(" or ")} to split the gap.`
        : `Adjust loft trim or add a bridge club between ${worst.fromShort} and ${worst.toShort}.`;
    return {
      headline: `Dead zone: ${worst.delta} yd drop from ${worst.fromShort} to ${worst.toShort}`,
      suggestion: hint,
    };
  }

  if (overlaps.length > 0) {
    const worst = overlaps.reduce((a, b) => (b.delta < a.delta ? b : a), overlaps[0]!);
    const deltaCopy =
      worst.delta <= 0
        ? `${worst.toShort} matches or flies past ${worst.fromShort}`
        : `only ${worst.delta} yds apart`;
    return {
      headline: `Overlap: ${worst.fromShort} and ${worst.toShort} (${deltaCopy})`,
      suggestion: `Mute one of them or bend loft trim to separate their carry numbers.`,
    };
  }

  const amberCount = gaps.filter((g) => g.status === "tight" || g.status === "stretch").length;
  if (amberCount > 0) {
    const firstAmber = gaps.find((g) => g.status === "tight" || g.status === "stretch")!;
    const direction = firstAmber.status === "tight" ? "tight" : "wide";
    return {
      headline: `${amberCount} ${amberCount === 1 ? "gap" : "gaps"} slightly ${direction}`,
      suggestion: `${firstAmber.fromShort} → ${firstAmber.toShort} is ${firstAmber.delta} yds. A 1° loft trim nudges carry ~2.5 yds.`,
    };
  }

  if (overUsgaLimit) {
    return {
      headline: "Dialed gaps, but over the 14-club limit",
      suggestion: "Mute one channel so your bag stays legal with a putter.",
    };
  }

  return {
    headline: "Bag is dialed in",
    suggestion: "Every active pair sits cleanly inside its target gapping window.",
  };
}

/** Encode console state into a compact URL hash string (without leading #). */
export function encodeBagHash(clubs: ClubChannel[], lie: LieMode): string {
  const parts = clubs.map((c) => {
    const trim = c.loftTrim === 0 ? "0" : String(c.loftTrim);
    return `${c.id}:${c.carry}:${trim}:${c.active ? "1" : "0"}`;
  });
  return `lie=${lie}&bag=${parts.join(",")}`;
}

/** Decode console state from URL hash string (with or without leading #). */
export function decodeBagHash(hash: string): { clubs: ClubChannel[]; lie: LieMode } | null {
  const clean = hash.replace(/^#/, "").trim();
  if (!clean) return null;
  const params = new URLSearchParams(clean);
  const bagParam = params.get("bag");
  if (!bagParam) return null;

  const lieRaw = params.get("lie");
  const lie: LieMode = lieRaw === "tee" ? "tee" : "turf";

  const entries = new Map<string, { carry: number; loftTrim: number; active: boolean }>();
  for (const token of bagParam.split(",")) {
    const [id, carryStr, trimStr, activeStr] = token.split(":");
    if (!id || !carryStr) continue;
    const carry = Number(carryStr);
    const loftTrim = Number(trimStr ?? "0");
    if (!Number.isFinite(carry) || !Number.isFinite(loftTrim)) continue;
    entries.set(id, {
      carry: Math.round(carry),
      loftTrim: Math.max(-2, Math.min(2, Math.round(loftTrim * 2) / 2)),
      active: activeStr !== "0",
    });
  }

  if (entries.size === 0) return null;

  const base = cloneClubs(BAG_PRESETS[0]!.clubs);
  const clubs = base.map((c) => {
    const found = entries.get(c.id);
    if (!found) return c;
    return {
      ...c,
      carry: Math.max(c.minCarry, Math.min(c.maxCarry, found.carry)),
      loftTrim: found.loftTrim,
      active: found.active,
    };
  });

  return { clubs, lie };
}

/** Map a Stock Yardage v1 export JSON onto the console's clubs using the last-5-good median carry. */
export interface StockYardageImportResult {
  clubs: ClubChannel[];
  matchedCount: number;
  playerName: string;
}

interface StockShot {
  playerId?: string;
  clubId?: string;
  carry?: number;
  good?: boolean;
  at?: string;
}

interface StockClub {
  id?: string;
  short?: string;
  site?: string;
}

interface StockPlayer {
  id?: string;
  name?: string;
  clubs?: StockClub[];
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function matchChannelId(club: StockClub): string | null {
  const candidates = [club.id, club.site, club.short]
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.toLowerCase().trim());

  for (const cand of candidates) {
    if (cand === "driver" || cand === "dr") return "driver";
    if (cand === "hybrid" || cand === "4h" || cand === "5h" || cand === "3h") return "4h";
    if (CHANNEL_SPECS.some((s) => s.id === cand)) return cand;
  }
  return null;
}

export function importStockYardageJson(raw: string): StockYardageImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Could not parse JSON file.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid Stock Yardage export file.");
  }

  const obj = parsed as {
    format?: string;
    players?: StockPlayer[];
    shots?: StockShot[];
  };

  if (obj.format !== "stock-yardage" || !Array.isArray(obj.players) || !Array.isArray(obj.shots)) {
    throw new Error("Expected a Stock Yardage export file (format: \"stock-yardage\").");
  }

  const player = obj.players[0];
  if (!player || !Array.isArray(player.clubs)) {
    throw new Error("No player bag found in this Stock Yardage export.");
  }

  const playerShots = obj.shots.filter(
    (s) => s.playerId === player.id && s.good !== false && typeof s.carry === "number" && s.carry > 0
  );

  const carryByChannel = new Map<string, number>();

  for (const club of player.clubs) {
    const channelId = matchChannelId(club);
    if (!channelId || !club.id) continue;

    const clubShots = playerShots
      .filter((s) => s.clubId === club.id)
      .sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")))
      .slice(0, 5)
      .map((s) => s.carry!);

    if (clubShots.length > 0) {
      carryByChannel.set(channelId, median(clubShots));
    }
  }

  if (carryByChannel.size === 0) {
    throw new Error("No good carry shots found in this export.");
  }

  const base = cloneClubs(BAG_PRESETS[0]!.clubs);
  const clubs = base.map((c) => {
    const imported = carryByChannel.get(c.id);
    if (imported === undefined) {
      return { ...c, active: false, loftTrim: 0 };
    }
    return {
      ...c,
      carry: Math.max(c.minCarry, Math.min(c.maxCarry, Math.round(imported))),
      active: true,
      loftTrim: 0,
    };
  });

  return {
    clubs,
    matchedCount: carryByChannel.size,
    playerName: player.name || "Imported Bag",
  };
}
