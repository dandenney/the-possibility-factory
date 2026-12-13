export interface ClubSpec {
  id: string;
  label: string;
  short: string;
  /** Stock carry distance in yards */
  carry: number;
  /** Green-box half-size depth (± yards, 1 sigma ≈ spread / 1.28) */
  depthSpread: number;
  /** Green-box half-size lateral width (± yards, 1 sigma ≈ spread / 1.28) */
  lateralSpread: number;
  /** Probability of a contact mishit (fat/thin/top, 0..0.5) */
  mishitRate: number;
  /** Average fairway rollout in yards */
  rollout: number;
  /** Optional origin tag for UI clarity after partial CSV import */
  source?: "preset" | "stock-yardage" | "skytrak" | "golftec" | "edited";
}

export interface BagProfile {
  id: string;
  name: string;
  subtitle: string;
  puttingSkill: "tour" | "low" | "mid" | "high";
  clubs: ClubSpec[];
}

export type TourBaselineId = "pga" | "kft";

const round1 = (v: number) => Math.round(v * 10) / 10;

function makeClub(
  id: string,
  label: string,
  short: string,
  carry: number,
  spreadPct: number,
  mishitRate: number,
  rollout: number,
  lateralRatio = 1.0,
): ClubSpec {
  const depth = Math.max(3, round1(carry * spreadPct));
  const lateral = Math.max(3, round1(carry * spreadPct * lateralRatio));
  return {
    id,
    label,
    short,
    carry,
    depthSpread: depth,
    lateralSpread: lateral,
    mishitRate,
    rollout,
    source: "preset",
  };
}

export const AMATEUR_PRESETS: BagProfile[] = [
  {
    id: "dan",
    name: "Dan's Bag",
    subtitle: "Real Ball Flight data · Stock Yardage (Dec 5) + SkyTrak (Dec 4) + GOLFTEC",
    puttingSkill: "high",
    clubs: [
      { id: "driver", label: "Driver", short: "DR", carry: 172, depthSpread: 23, lateralSpread: 33, mishitRate: 0.4, rollout: 16, source: "golftec" },
      { id: "hybrid", label: "4 Hybrid", short: "4H", carry: 147, depthSpread: 17, lateralSpread: 18, mishitRate: 0.25, rollout: 10, source: "golftec" },
      { id: "6i", label: "6 Iron", short: "6I", carry: 135, depthSpread: 10, lateralSpread: 16, mishitRate: 0.45, rollout: 12, source: "skytrak" },
      { id: "7i", label: "7 Iron", short: "7I", carry: 126, depthSpread: 10, lateralSpread: 15, mishitRate: 0.3, rollout: 8, source: "stock-yardage" },
      { id: "9i", label: "9 Iron", short: "9I", carry: 122, depthSpread: 11.5, lateralSpread: 14.5, mishitRate: 0.45, rollout: 7, source: "skytrak" },
      { id: "8i", label: "8 Iron", short: "8I", carry: 113, depthSpread: 11.5, lateralSpread: 13, mishitRate: 0.28, rollout: 8, source: "stock-yardage" },
      { id: "sw", label: "Sand Wedge", short: "SW", carry: 100, depthSpread: 18, lateralSpread: 12, mishitRate: 0.25, rollout: 3, source: "stock-yardage" },
      { id: "gw", label: "Gap Wedge", short: "GW", carry: 91, depthSpread: 18.5, lateralSpread: 11, mishitRate: 0.25, rollout: 4, source: "stock-yardage" },
      { id: "pw", label: "Pitching Wedge", short: "PW", carry: 84, depthSpread: 14, lateralSpread: 10, mishitRate: 0.25, rollout: 4, source: "stock-yardage" },
    ],
  },
  {
    id: "18hdcp",
    name: "Everyday 18-Hdcp",
    subtitle: "215 yd driver · ±10% green-box spread",
    puttingSkill: "mid",
    clubs: [
      makeClub("driver", "Driver", "DR", 215, 0.1, 0.14, 18, 1.15),
      makeClub("5w", "5 Wood", "5W", 185, 0.1, 0.13, 12, 1.1),
      makeClub("5i", "5 Iron", "5i", 155, 0.1, 0.12, 8, 1.05),
      makeClub("7i", "7 Iron", "7i", 135, 0.1, 0.11, 6, 1.0),
      makeClub("9i", "9 Iron", "9i", 115, 0.1, 0.1, 4, 0.95),
      makeClub("pw", "Pitching Wedge", "PW", 100, 0.1, 0.09, 3, 0.95),
      makeClub("sw", "Sand Wedge", "SW", 75, 0.11, 0.09, 2, 0.95),
    ],
  },
  {
    id: "10hdcp",
    name: "10-Handicap",
    subtitle: "240 yd driver · ±8% green-box spread",
    puttingSkill: "low",
    clubs: [
      makeClub("driver", "Driver", "DR", 240, 0.08, 0.07, 20, 1.1),
      makeClub("3w", "3 Wood", "3W", 215, 0.08, 0.07, 14, 1.05),
      makeClub("hybrid", "4 Hybrid", "4H", 195, 0.08, 0.06, 10, 1.0),
      makeClub("6i", "6 Iron", "6i", 170, 0.08, 0.06, 7, 1.0),
      makeClub("7i", "7 Iron", "7i", 158, 0.08, 0.05, 6, 0.95),
      makeClub("8i", "8 Iron", "8i", 146, 0.08, 0.05, 5, 0.95),
      makeClub("9i", "9 Iron", "9i", 134, 0.08, 0.05, 4, 0.9),
      makeClub("pw", "Pitching Wedge", "PW", 120, 0.08, 0.04, 3, 0.9),
      makeClub("gw", "Gap Wedge", "GW", 105, 0.08, 0.04, 2, 0.9),
      makeClub("sw", "Sand Wedge", "SW", 88, 0.09, 0.04, 2, 0.9),
    ],
  },
  {
    id: "25hdcp",
    name: "25-Handicap",
    subtitle: "185 yd driver · ±14% green-box spread",
    puttingSkill: "high",
    clubs: [
      makeClub("driver", "Driver", "DR", 185, 0.14, 0.2, 15, 1.2),
      makeClub("5w", "5 Wood", "5W", 160, 0.14, 0.18, 10, 1.15),
      makeClub("7i", "7 Iron", "7i", 120, 0.13, 0.16, 6, 1.05),
      makeClub("9i", "9 Iron", "9i", 100, 0.13, 0.15, 4, 1.0),
      makeClub("pw", "Pitching Wedge", "PW", 85, 0.13, 0.14, 3, 1.0),
      makeClub("sw", "Sand Wedge", "SW", 65, 0.14, 0.14, 2, 1.0),
    ],
  },
];

export const TOUR_BASELINES: Record<TourBaselineId, BagProfile> = {
  pga: {
    id: "pga",
    name: "PGA Tour Pro",
    subtitle: "295 yd driver · ShotLink tour dispersion",
    puttingSkill: "tour",
    clubs: [
      makeClub("driver", "Driver", "DR", 295, 0.052, 0.01, 22, 1.12),
      makeClub("3w", "3 Wood", "3W", 265, 0.05, 0.01, 15, 1.05),
      makeClub("3i", "3 Iron", "3i", 235, 0.048, 0.01, 10, 1.0),
      makeClub("5i", "5 Iron", "5i", 208, 0.046, 0.01, 7, 1.0),
      makeClub("7i", "7 Iron", "7i", 182, 0.045, 0.008, 5, 0.95),
      makeClub("8i", "8 Iron", "8i", 168, 0.044, 0.008, 4, 0.95),
      makeClub("9i", "9 Iron", "9i", 154, 0.044, 0.008, 3, 0.92),
      makeClub("pw", "Pitching Wedge", "PW", 140, 0.042, 0.006, 2, 0.9),
      makeClub("gw", "Gap Wedge", "GW", 125, 0.042, 0.006, 1, 0.9),
      makeClub("sw", "Sand Wedge", "SW", 110, 0.045, 0.006, 1, 0.9),
      makeClub("lw", "Lob Wedge", "LW", 92, 0.05, 0.006, 0, 0.9),
    ],
  },
  kft: {
    id: "kft",
    name: "Korn Ferry Pro",
    subtitle: "288 yd driver · KFT tour dispersion",
    puttingSkill: "tour",
    clubs: [
      makeClub("driver", "Driver", "DR", 288, 0.056, 0.015, 21, 1.15),
      makeClub("3w", "3 Wood", "3W", 258, 0.054, 0.015, 14, 1.08),
      makeClub("3i", "3 Iron", "3i", 230, 0.052, 0.012, 10, 1.0),
      makeClub("5i", "5 Iron", "5i", 202, 0.05, 0.012, 7, 1.0),
      makeClub("7i", "7 Iron", "7i", 177, 0.049, 0.01, 5, 0.96),
      makeClub("8i", "8 Iron", "8i", 164, 0.048, 0.01, 4, 0.95),
      makeClub("9i", "9 Iron", "9i", 150, 0.048, 0.01, 3, 0.94),
      makeClub("pw", "Pitching Wedge", "PW", 136, 0.046, 0.008, 2, 0.92),
      makeClub("gw", "Gap Wedge", "GW", 122, 0.046, 0.008, 1, 0.92),
      makeClub("sw", "Sand Wedge", "SW", 107, 0.048, 0.008, 1, 0.92),
      makeClub("lw", "Lob Wedge", "LW", 89, 0.052, 0.008, 0, 0.92),
    ],
  },
};

export function cloneBag(profile: BagProfile): BagProfile {
  return {
    ...profile,
    clubs: profile.clubs.map((c) => ({ ...c })),
  };
}

export function getPreset(id: string): BagProfile {
  const found = AMATEUR_PRESETS.find((p) => p.id === id) ?? AMATEUR_PRESETS[0]!;
  return cloneBag(found);
}

/* ---------- Club normalization & rollout defaults ---------- */

const CLUB_LABELS: Record<string, { label: string; short: string; rollout: number }> = {
  driver: { label: "Driver", short: "DR", rollout: 18 },
  "3w": { label: "3 Wood", short: "3W", rollout: 13 },
  "5w": { label: "5 Wood", short: "5W", rollout: 11 },
  "7w": { label: "7 Wood", short: "7W", rollout: 9 },
  hybrid: { label: "Hybrid", short: "HY", rollout: 9 },
  "3i": { label: "3 Iron", short: "3i", rollout: 9 },
  "4i": { label: "4 Iron", short: "4i", rollout: 8 },
  "5i": { label: "5 Iron", short: "5i", rollout: 8 },
  "6i": { label: "6 Iron", short: "6i", rollout: 7 },
  "7i": { label: "7 Iron", short: "7i", rollout: 6 },
  "8i": { label: "8 Iron", short: "8i", rollout: 5 },
  "9i": { label: "9 Iron", short: "9i", rollout: 4 },
  pw: { label: "Pitching Wedge", short: "PW", rollout: 3 },
  gw: { label: "Gap Wedge", short: "GW", rollout: 2 },
  sw: { label: "Sand Wedge", short: "SW", rollout: 2 },
  lw: { label: "Lob Wedge", short: "LW", rollout: 1 },
};

export function normalizeClubKey(raw: string): string | undefined {
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (s in CLUB_LABELS) return s;
  const iron = s.match(/^(\d)\s*-?\s*(?:iron|i)$/);
  if (iron) {
    const key = `${iron[1]}i`;
    if (key in CLUB_LABELS) return key;
  }
  const wood = s.match(/^(\d)\s*-?\s*(?:wood|w)$/);
  if (wood) {
    const key = `${wood[1]}w`;
    if (key in CLUB_LABELS) return key;
  }
  if (/hybrid|rescue|\dh\b/.test(s)) return "hybrid";
  if (/^(dr|driver|1w|1\s*wood)$/.test(s)) return "driver";
  if (/^(pw|pitching\s*wedge)$/.test(s)) return "pw";
  if (/^(gw|aw|gap\s*wedge|approach\s*wedge|50|52)$/.test(s)) return "gw";
  if (/^(sw|sand\s*wedge|54|56)$/.test(s)) return "sw";
  if (/^(lw|lob\s*wedge|58|60)$/.test(s)) return "lw";
  return undefined;
}

function defaultRollout(id: string, carry: number): number {
  const known = CLUB_LABELS[id];
  if (known) return known.rollout;
  if (carry >= 200) return 16;
  if (carry >= 165) return 10;
  if (carry >= 130) return 6;
  return 3;
}

/* ---------- Stock Yardage v1 JSON Importer ---------- */

interface StockSpread {
  low: number;
  typical: number;
  high: number;
  n: number;
}

interface StockExportClub {
  id?: string;
  label?: string;
  short?: string;
  site?: string;
  carry?: { tee?: StockSpread; ground?: StockSpread };
}

interface StockExportFile {
  format?: string;
  version?: number;
  players?: Array<{
    id?: string;
    name?: string;
    card?: StockExportClub[];
  }>;
}

export interface ImportedStockResult {
  players: Array<{
    id: string;
    name: string;
    importedCount: number;
    bag: BagProfile;
  }>;
}

function isWoodKey(id: string): boolean {
  return id === "driver" || id === "3w" || id === "5w" || id === "7w";
}

/**
 * Parse a Stock Yardage v1 JSON export (`format: "stock-yardage"`).
 * Uses `carry.tee` for driver/woods and `carry.ground` for irons/wedges (with fallback).
 * Missing clubs stay filled from `fallback` so every hole remains playable.
 */
export function importStockYardageJson(text: string, fallback: BagProfile = AMATEUR_PRESETS[0]!): ImportedStockResult {
  let parsed: StockExportFile;
  try {
    parsed = JSON.parse(text) as StockExportFile;
  } catch {
    throw new Error("Could not parse JSON file. Expected a Stock Yardage export.");
  }
  if (parsed.format !== "stock-yardage" || !Array.isArray(parsed.players)) {
    throw new Error("That file is not a Stock Yardage export (expected format: \"stock-yardage\").");
  }

  const players = parsed.players
    .map((p) => {
      const imported: ClubSpec[] = [];
      for (const c of p.card ?? []) {
        const key = normalizeClubKey(c.site ?? c.short ?? c.label ?? c.id ?? "") ?? (c.id || "");
        if (key === "putter") continue;
        const spread = isWoodKey(key)
          ? (c.carry?.tee ?? c.carry?.ground)
          : (c.carry?.ground ?? c.carry?.tee);
        if (!spread || !Number.isFinite(spread.typical) || spread.typical <= 0) continue;

        const carry = Math.round(spread.typical);
        const halfRange = spread.n >= 2 && Number.isFinite(spread.high) && Number.isFinite(spread.low)
          ? (spread.high - spread.low) / 2
          : carry * 0.1;
        const depthSpread = round1(Math.max(carry * 0.04, Math.min(carry * 0.22, halfRange || carry * 0.1)));
        const lateralSpread = round1(Math.max(4, carry * 0.1));
        imported.push({
          id: key || String(c.id ?? imported.length),
          label: String(c.label ?? CLUB_LABELS[key]?.label ?? key),
          short: String(c.short ?? CLUB_LABELS[key]?.short ?? key.toUpperCase()),
          carry,
          depthSpread,
          lateralSpread,
          mishitRate: 0.1,
          rollout: defaultRollout(key, carry),
          source: "stock-yardage",
        });
      }
      if (imported.length === 0) return null;

      // Merge with fallback clubs only if fewer than 4 clubs were imported
      const clubs = imported.length >= 4
        ? imported.sort((a, b) => b.carry - a.carry)
        : mergeWithFallback(imported, fallback.clubs);

      return {
        id: String(p.id ?? "player"),
        name: String(p.name ?? "Imported Player"),
        importedCount: imported.length,
        bag: {
          id: `stock-${p.id ?? "player"}`,
          name: `${p.name ?? "Player"} (Stock Yardage)`,
          subtitle: `${imported.length} clubs imported from Stock Yardage JSON`,
          puttingSkill: fallback.puttingSkill,
          clubs,
        },
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (players.length === 0) {
    throw new Error("No clubs with carry yardages found in that Stock Yardage file.");
  }
  return { players };
}

/* ---------- SkyTrak CSV Importer ---------- */

const SOLID_SMASH = 1.2;
const LAUNCH_FLOOR = 8;

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function quantile(xs: number[], q: number): number | undefined {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (s.length === 0) return undefined;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

function pickCol(header: string[], aliases: string[]): number {
  const norm = header.map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_"));
  for (const a of aliases) {
    const idx = norm.indexOf(a);
    if (idx !== -1) return idx;
  }
  return -1;
}

export interface ImportedSkyTrakResult {
  bag: BagProfile;
  importedClubs: number;
  totalShots: number;
  solidShots: number;
}

/**
 * Parse a SkyTrak shot-by-shot CSV (matching dandenney.com/golf's SkyTrak schema
 * and tolerant of common launch monitor header names like Carry / Offline / Side).
 */
export function importSkyTrakCsv(text: string, fallback: BagProfile = AMATEUR_PRESETS[0]!): ImportedSkyTrakResult {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim() !== "");
  if (lines.length < 2) {
    throw new Error("CSV file has no shot rows.");
  }

  const header = splitCsvLine(lines[0]!);
  const iClub = pickCol(header, ["club", "club_name", "club_type"]);
  const iCarry = pickCol(header, ["carry", "carry_yds", "carry_yards", "carry_distance"]);
  const iOffline = pickCol(header, ["offline", "side", "side_yds", "offline_yds", "lateral"]);
  const iSmash = pickCol(header, ["smash_factor", "smash", "ptr"]);
  const iLaunch = pickCol(header, ["launch_angle", "launch", "vla"]);

  if (iClub === -1 || iCarry === -1) {
    throw new Error("CSV must include at least 'club' and 'carry' columns.");
  }

  interface RowShot {
    clubKey: string;
    carry: number;
    offline: number;
    solid: boolean;
  }

  const byClub = new Map<string, RowShot[]>();
  let totalShots = 0;
  let solidShots = 0;

  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const clubKey = normalizeClubKey(cells[iClub] ?? "");
    const carry = Number(cells[iCarry]);
    if (!clubKey || clubKey === "putter" || !Number.isFinite(carry) || carry <= 0) continue;

    const offlineRaw = iOffline !== -1 ? Number(cells[iOffline]) : Number.NaN;
    const offline = Number.isFinite(offlineRaw) ? offlineRaw : 0;
    const smash = iSmash !== -1 ? Number(cells[iSmash]) : Number.NaN;
    const launch = iLaunch !== -1 ? Number(cells[iLaunch]) : Number.NaN;

    const hasQualityCols = Number.isFinite(smash) || Number.isFinite(launch);
    const solid = hasQualityCols
      ? (!Number.isFinite(smash) || smash >= SOLID_SMASH) && (!Number.isFinite(launch) || launch >= LAUNCH_FLOOR)
      : carry >= 30;

    totalShots++;
    if (solid) solidShots++;
    const arr = byClub.get(clubKey) ?? [];
    arr.push({ clubKey, carry, offline, solid });
    byClub.set(clubKey, arr);
  }

  if (byClub.size === 0) {
    throw new Error("No recognizable golf clubs and carry numbers found in that CSV.");
  }

  const imported: ClubSpec[] = [];
  for (const [key, shots] of byClub.entries()) {
    const solidList = shots.filter((s) => s.solid);
    const pool = solidList.length >= 2 ? solidList : shots;
    const carries = pool.map((s) => s.carry);
    const medCarry = quantile(carries, 0.5) ?? carries[0]!;
    const p25 = quantile(carries, 0.25) ?? medCarry;
    const p75 = quantile(carries, 0.75) ?? medCarry;
    // Scale IQR to approximate ±80% green-box half-width, clamped sensibly
    const iqrHalf = ((p75 - p25) / 2) * 1.4;
    const depthSpread = round1(
      Math.max(medCarry * 0.04, Math.min(medCarry * 0.24, iqrHalf > 1 ? iqrHalf : medCarry * 0.1)),
    );

    const absOfflines = pool.map((s) => Math.abs(s.offline));
    const medAbsOff = quantile(absOfflines, 0.5) ?? 0;
    const latEst = medAbsOff > 0.5 ? medAbsOff * 1.45 : medCarry * 0.1;
    const lateralSpread = round1(Math.max(4, Math.min(medCarry * 0.26, latEst)));

    const mishitRate = round1(Math.min(0.45, Math.max(0.02, 1 - solidList.length / shots.length)));
    const meta = CLUB_LABELS[key] ?? { label: key.toUpperCase(), short: key.toUpperCase(), rollout: defaultRollout(key, medCarry) };

    imported.push({
      id: key,
      label: meta.label,
      short: meta.short,
      carry: Math.round(medCarry),
      depthSpread,
      lateralSpread,
      mishitRate,
      rollout: meta.rollout,
      source: "skytrak",
    });
  }

  const clubs = mergeWithFallback(imported, fallback.clubs);
  return {
    importedClubs: imported.length,
    totalShots,
    solidShots,
    bag: {
      id: "skytrak-import",
      name: "SkyTrak Import",
      subtitle: `${imported.length} club${imported.length === 1 ? "" : "s"} from ${totalShots} shots (${solidShots} solid)`,
      puttingSkill: fallback.puttingSkill,
      clubs,
    },
  };
}

function mergeWithFallback(imported: ClubSpec[], fallback: ClubSpec[]): ClubSpec[] {
  const byId = new Map<string, ClubSpec>();
  for (const c of fallback) byId.set(c.id, { ...c, source: "preset" });
  for (const c of imported) byId.set(c.id, c);
  return [...byId.values()].sort((a, b) => b.carry - a.carry);
}

/* ---------- URL Hash State ---------- */

export interface HashState {
  hole?: string;
  preset?: string;
  tour?: TourBaselineId;
  seed?: number;
}

export function encodeHash(state: Required<HashState>): string {
  const p = new URLSearchParams();
  p.set("hole", state.hole);
  p.set("preset", state.preset);
  p.set("tour", state.tour);
  p.set("seed", String(state.seed));
  return `#${p.toString()}`;
}

export function decodeHash(hash: string): HashState {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return {};
  const p = new URLSearchParams(raw);
  const out: HashState = {};
  const hole = p.get("hole");
  if (hole) out.hole = hole;
  const preset = p.get("preset");
  if (preset) out.preset = preset;
  const tour = p.get("tour");
  if (tour === "pga" || tour === "kft") out.tour = tour;
  const seed = Number(p.get("seed"));
  if (Number.isInteger(seed) && seed > 0) out.seed = seed;
  return out;
}
