import { type BagProfile, type ClubSpec } from "./bag.ts";
import { distance, resolveWaterDrop, surfaceAt, type HoleDef, type Point, type Surface } from "./holes.ts";

export type ShotCategory = "ott" | "app" | "arg" | "putt";

export interface ShotTrace {
  playIndex: number;
  stroke: number;
  category: ShotCategory;
  clubShort: string;
  from: Point;
  aim: Point;
  carryPoint: Point;
  landPoint: Point;
  surfaceBefore: Surface | "tee";
  surfaceAfter: Surface;
  penalty: number;
  mishit: boolean;
  /** Broadie-style Strokes Gained vs PGA baseline (positive = gained) */
  strokesGained: number;
}

export interface PlayResult {
  playIndex: number;
  score: number;
  putts: number;
  penalties: number;
  fairwayHit: boolean | null;
  gir: boolean;
  shots: ShotTrace[];
  sg: Record<ShotCategory, number>;
}

export interface SideSummary {
  name: string;
  avgScore: number;
  toPar: number;
  fairwayPct: number | null;
  girPct: number;
  penaltyPct: number;
  avgTeeCarry: number;
  avgApproachDist: number;
  avgPutts: number;
  scoreDist: {
    birdieOrBetter: number;
    par: number;
    bogey: number;
    doublePlus: number;
  };
  avgSg: Record<ShotCategory, number>;
  plays: PlayResult[];
}

export interface SeparationBreakdown {
  /** Positive = strokes Your Bag loses to Tour Pro */
  total: number;
  ott: number;
  app: number;
  arg: number;
  putt: number;
}

export interface SimulationReport {
  holeId: string;
  seed: number;
  nPlays: number;
  amateur: SideSummary;
  pro: SideSummary;
  separation: SeparationBreakdown;
  takeaway: string;
}

/* ---------- Deterministic PRNG (Mulberry32) ---------- */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/* ---------- Broadie-style Expected Strokes Baseline ---------- */

const BASELINE_FAIRWAY: Array<[number, number]> = [
  [0, 1.0],
  [10, 2.18],
  [20, 2.4],
  [40, 2.6],
  [60, 2.7],
  [100, 2.8],
  [140, 2.91],
  [180, 3.08],
  [220, 3.29],
  [260, 3.52],
  [320, 3.82],
  [400, 4.02],
  [470, 4.18],
  [560, 4.72],
];

const BASELINE_GREEN_FEET: Array<[number, number]> = [
  [0, 0],
  [3, 1.04],
  [6, 1.34],
  [10, 1.61],
  [15, 1.78],
  [25, 1.94],
  [40, 2.08],
  [60, 2.21],
  [90, 2.35],
];

function interp(table: Array<[number, number]>, x: number): number {
  if (x <= table[0]![0]) return table[0]![1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i]!;
    const [x0, y0] = table[i - 1]!;
    if (x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  const [x1, y1] = table[table.length - 1]!;
  const [x0, y0] = table[table.length - 2]!;
  const slope = (y1 - y0) / (x1 - x0);
  return y1 + slope * (x - x1);
}

export function expectedStrokes(distYards: number, surface: Surface | "tee"): number {
  if (surface === "green") {
    return interp(BASELINE_GREEN_FEET, Math.max(0, distYards * 3));
  }
  const base = interp(BASELINE_FAIRWAY, Math.max(0, distYards));
  if (surface === "tee") return base - 0.04;
  if (surface === "fairway") return base;
  if (surface === "rough") return base + (distYards > 40 ? 0.24 : 0.16);
  if (surface === "bunker") return base + (distYards > 40 ? 0.42 : 0.28);
  // water (before drop penalty is applied)
  return base + 0.35;
}

/* ---------- Club Selection & Aiming ---------- */

function pickClub(bag: BagProfile, targetDist: number, surface: Surface | "tee", maxCarry?: number): ClubSpec {
  const sorted = [...bag.clubs].sort((a, b) => b.carry - a.carry);
  const lieFactor = surface === "rough" ? 0.92 : surface === "bunker" ? 0.82 : 1.0;

  if (surface === "tee" && maxCarry !== undefined) {
    // Pick longest club whose carry + rollout stays safely under maxCarry
    const safe = sorted.find((c) => c.carry <= maxCarry);
    return safe ?? sorted[sorted.length - 1]!;
  }

  // On tee for par 4/5, take longest club if hole is longer than driver + 30
  if (surface === "tee" && targetDist > sorted[0]!.carry + 25) {
    return sorted[0]!;
  }

  // Off the deck, don't hit driver from rough/bunker or fairway unless it's the only long club
  const eligible = surface === "tee" ? sorted : sorted.filter((c) => c.id !== "driver");
  const pool = eligible.length > 0 ? eligible : sorted;

  // Find club whose effective carry is closest to targetDist (prefer slight under vs huge over)
  let best = pool[pool.length - 1]!;
  let bestDiff = Infinity;
  for (const c of pool) {
    const eff = c.carry * lieFactor;
    const diff = Math.abs(eff - targetDist);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = c;
    }
  }
  return best;
}

function chooseAim(hole: HoleDef, from: Point, stroke: number, bag: BagProfile): { aim: Point; club: ClubSpec; partialFactor: number } {
  const distToPin = distance(from, hole.pin);
  const surfaceBefore: Surface | "tee" = stroke === 1 ? "tee" : surfaceAt(hole, from);

  // Par 3 tee shot: aim at green center (or pin for pro)
  if (stroke === 1 && hole.par === 3) {
    const aim = bag.puttingSkill === "tour" ? hole.pin : hole.green.center;
    const d = distance(from, aim);
    const club = pickClub(bag, d, "tee");
    const partialFactor = Math.min(1, Math.max(0.35, d / club.carry));
    return { aim, club, partialFactor };
  }

  // Par 4/5 tee shot
  if (stroke === 1) {
    const club = pickClub(bag, distToPin, "tee", hole.maxSafeTeeCarry);
    const aim = hole.teeAim;
    return { aim, club, partialFactor: 1 };
  }

  // Par 5 layup logic: if green is out of reach with longest fairway club, aim for layupTarget
  const longestDeck = bag.clubs.filter((c) => c.id !== "driver").sort((a, b) => b.carry - a.carry)[0] ?? bag.clubs[0]!;
  const lieFactor = surfaceBefore === "rough" ? 0.92 : surfaceBefore === "bunker" ? 0.82 : 1.0;
  if (hole.layupTarget && distToPin > longestDeck.carry * lieFactor + 18 && from.y < hole.layupTarget.y - 45) {
    const distToLayup = distance(from, hole.layupTarget);
    const club = pickClub(bag, distToLayup, surfaceBefore);
    const partialFactor = Math.min(1, Math.max(0.45, distToLayup / (club.carry * lieFactor)));
    return { aim: hole.layupTarget, club, partialFactor };
  }

  // Approach or short game toward green
  const aim = distToPin > 60 ? hole.green.center : hole.pin;
  const distToAim = distance(from, aim);
  const club = pickClub(bag, distToAim, surfaceBefore);
  const effCarry = club.carry * lieFactor;
  const partialFactor = Math.min(1, Math.max(0.12, distToAim / effCarry));
  return { aim, club, partialFactor };
}

/* ---------- Putting Model ---------- */

function simulatePutts(distYards: number, skill: BagProfile["puttingSkill"], rng: () => number): number {
  const feet = Math.max(0.5, distYards * 3);
  const skillOffset = skill === "tour" ? 0 : skill === "low" ? 0.14 : skill === "mid" ? 0.28 : 0.42;

  // Probability of 1-putt decays smoothly with distance
  const p1 = Math.max(0.01, Math.min(0.99, Math.exp(-feet / (skill === "tour" ? 11.5 : skill === "low" ? 9.5 : 8.0))));
  // Probability of 3-putt grows with distance and lower skill
  const p3 = Math.max(0, Math.min(0.65, (feet - 14) / (skill === "tour" ? 160 : skill === "low" ? 95 : skill === "mid" ? 68 : 52) + skillOffset * 0.18));

  const r = rng();
  if (r < p1) return 1;
  if (r < 1 - p3) return 2;
  // Occasional 4-putt for high handicappers from >45 ft
  if (skill === "high" && feet > 45 && rng() < 0.12) return 4;
  return 3;
}

/* ---------- Single Play Simulation ---------- */

const MAX_NON_PUTT_STROKES = 8;

function simulateOnePlay(hole: HoleDef, bag: BagProfile, playIndex: number, rng: () => number): PlayResult {
  const shots: ShotTrace[] = [];
  const sg: Record<ShotCategory, number> = { ott: 0, app: 0, arg: 0, putt: 0 };

  let pos: Point = { ...hole.tee };
  let stroke = 0;
  let penalties = 0;
  let fairwayHit: boolean | null = hole.par === 3 ? null : false;
  let gir = false;

  while (stroke < MAX_NON_PUTT_STROKES) {
    stroke++;
    const surfaceBefore: Surface | "tee" = stroke === 1 ? "tee" : surfaceAt(hole, pos);
    const distBefore = distance(pos, hole.pin);
    const expBefore = expectedStrokes(distBefore, surfaceBefore);

    const category: ShotCategory =
      stroke === 1 && hole.par !== 3
        ? "ott"
        : distBefore > 40 || (stroke === 1 && hole.par === 3)
          ? "app"
          : "arg";

    const { aim, club, partialFactor } = chooseAim(hole, pos, stroke, bag);
    const dx = aim.x - pos.x;
    const dy = aim.y - pos.y;
    const aimDist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / aimDist;
    const uy = dy / aimDist;
    // Perpendicular vector (+ right of target line)
    const rx = uy;
    const ry = -ux;

    const lieCarryFactor = surfaceBefore === "rough" ? 0.92 : surfaceBefore === "bunker" ? 0.82 : 1.0;
    const lieSpreadFactor = surfaceBefore === "rough" ? 1.25 : surfaceBefore === "bunker" ? 1.35 : 1.0;

    // Green-box half-size represents ~80% confidence (±1.28 sigma)
    const sigmaDepth = (club.depthSpread / 1.28) * Math.max(0.35, partialFactor) * lieSpreadFactor;
    const sigmaLat = (club.lateralSpread / 1.28) * Math.max(0.35, partialFactor) * lieSpreadFactor;

    const mishit = rng() < club.mishitRate;
    let carryDist: number;
    let latOffset: number;

    if (mishit) {
      // Contact miss (fat / thin / top): 52%–78% of intended carry, wider lateral scatter
      const targetCarry = club.carry * partialFactor * lieCarryFactor;
      carryDist = Math.max(12, targetCarry * (0.52 + rng() * 0.26));
      latOffset = gaussian(rng) * sigmaLat * 1.45;
    } else {
      const intendedCarry = club.carry * partialFactor * lieCarryFactor;
      carryDist = Math.max(5, intendedCarry + gaussian(rng) * sigmaDepth);
      latOffset = gaussian(rng) * sigmaLat;
    }

    const carryPoint: Point = {
      x: pos.x + ux * carryDist + rx * latOffset,
      y: pos.y + uy * carryDist + ry * latOffset,
    };

    const carrySurface = surfaceAt(hole, carryPoint);
    // Rollout happens on fairway/rough/green, not when ball splashes into water or plugs in sand
    const rolloutScale =
      carrySurface === "water" || carrySurface === "bunker"
        ? 0
        : carrySurface === "rough"
          ? 0.45
          : carrySurface === "green"
            ? 0.3
            : 1.0;
    const roll = (mishit ? club.rollout * 0.6 : club.rollout) * partialFactor * rolloutScale;
    const rawLand: Point = {
      x: carryPoint.x + ux * roll,
      y: carryPoint.y + uy * roll,
    };

    const landSurface = surfaceAt(hole, rawLand);
    let penalty = 0;
    let finalPos = rawLand;
    let finalSurface = landSurface;

    if (landSurface === "water") {
      penalty = 1;
      penalties += 1;
      finalPos = resolveWaterDrop(hole, pos, rawLand);
      finalSurface = surfaceAt(hole, finalPos);
    }

    if (stroke === 1 && hole.par !== 3) {
      fairwayHit = landSurface === "fairway";
    }

    const distAfter = distance(finalPos, hole.pin);
    const expAfter = expectedStrokes(distAfter, finalSurface);
    const shotSg = expBefore - expAfter - 1 - penalty;
    sg[category] += shotSg;

    shots.push({
      playIndex,
      stroke,
      category,
      clubShort: club.short,
      from: { ...pos },
      aim: { ...aim },
      carryPoint,
      landPoint: rawLand,
      surfaceBefore,
      surfaceAfter: landSurface,
      penalty,
      mishit,
      strokesGained: shotSg,
    });

    pos = finalPos;
    if (finalSurface === "green") {
      if (stroke + penalties <= hole.par - 2) {
        gir = true;
      }
      break;
    }
  }

  // Finish on the green with putting model
  const distOnGreen = distance(pos, hole.pin);
  const expOnGreen = expectedStrokes(distOnGreen, "green");
  const putts = simulatePutts(distOnGreen, bag.puttingSkill, rng);
  sg.putt += expOnGreen - putts;

  const totalScore = stroke + penalties + putts;
  return {
    playIndex,
    score: totalScore,
    putts,
    penalties,
    fairwayHit,
    gir,
    shots,
    sg,
  };
}

/* ---------- Aggregate 100 Plays & Separation Breakdown ---------- */

const r2 = (v: number) => Math.round(v * 100) / 100;
const r1 = (v: number) => Math.round(v * 10) / 10;

function summarizeSide(hole: HoleDef, name: string, plays: PlayResult[]): SideSummary {
  const n = plays.length;
  const avgScore = plays.reduce((s, p) => s + p.score, 0) / n;
  const fwPlays = plays.filter((p) => p.fairwayHit !== null);
  const fairwayPct = fwPlays.length > 0 ? (fwPlays.filter((p) => p.fairwayHit).length / fwPlays.length) * 100 : null;
  const girPct = (plays.filter((p) => p.gir).length / n) * 100;
  const penaltyPct = (plays.filter((p) => p.penalties > 0).length / n) * 100;
  const avgPutts = plays.reduce((s, p) => s + p.putts, 0) / n;

  const teeShots = plays.map((p) => p.shots[0]).filter((s): s is ShotTrace => Boolean(s));
  const avgTeeCarry =
    teeShots.reduce((s, sh) => s + distance(sh.from, sh.carryPoint), 0) / Math.max(1, teeShots.length);

  const firstApproaches = plays
    .map((p) => p.shots.find((s) => s.category === "app"))
    .filter((s): s is ShotTrace => Boolean(s));
  const avgApproachDist =
    firstApproaches.length > 0
      ? firstApproaches.reduce((s, sh) => s + distance(sh.from, hole.pin), 0) / firstApproaches.length
      : hole.yards;

  const scoreDist = { birdieOrBetter: 0, par: 0, bogey: 0, doublePlus: 0 };
  for (const p of plays) {
    const diff = p.score - hole.par;
    if (diff <= -1) scoreDist.birdieOrBetter++;
    else if (diff === 0) scoreDist.par++;
    else if (diff === 1) scoreDist.bogey++;
    else scoreDist.doublePlus++;
  }

  const avgSg: Record<ShotCategory, number> = {
    ott: plays.reduce((s, p) => s + p.sg.ott, 0) / n,
    app: plays.reduce((s, p) => s + p.sg.app, 0) / n,
    arg: plays.reduce((s, p) => s + p.sg.arg, 0) / n,
    putt: plays.reduce((s, p) => s + p.sg.putt, 0) / n,
  };

  return {
    name,
    avgScore: r2(avgScore),
    toPar: r2(avgScore - hole.par),
    fairwayPct: fairwayPct === null ? null : r1(fairwayPct),
    girPct: r1(girPct),
    penaltyPct: r1(penaltyPct),
    avgTeeCarry: Math.round(avgTeeCarry),
    avgApproachDist: Math.round(avgApproachDist),
    avgPutts: r2(avgPutts),
    scoreDist,
    avgSg: {
      ott: r2(avgSg.ott),
      app: r2(avgSg.app),
      arg: r2(avgSg.arg),
      putt: r2(avgSg.putt),
    },
    plays,
  };
}

function buildTakeaway(hole: HoleDef, am: SideSummary, pro: SideSummary, sep: SeparationBreakdown): string {
  const parts: Array<{ key: ShotCategory; label: string; val: number }> = [
    { key: "ott", label: "Off the tee", val: sep.ott },
    { key: "app", label: "Approach shots", val: sep.app },
    { key: "arg", label: "Around the green", val: sep.arg },
    { key: "putt", label: "Putting", val: sep.putt },
  ];
  parts.sort((a, b) => b.val - a.val);

  const top = parts[0]!;
  const sign = sep.total >= 0 ? "+" : "";
  const topSign = top.val >= 0 ? "+" : "";

  if (hole.par === 3) {
    const subject = top.key === "app" ? "Approach dispersion" : top.label;
    return `${subject} drives ${topSign}${top.val.toFixed(2)} of your ${sign}${sep.total.toFixed(2)} stroke gap — your bag hits the green ${am.girPct.toFixed(0)}% of plays vs. ${pro.girPct.toFixed(0)}% for the pro (${am.penaltyPct.toFixed(0)}% wet vs. ${pro.penaltyPct.toFixed(0)}%).`;
  }
  if (top.key === "ott") {
    return `Off the tee accounts for ${topSign}${top.val.toFixed(2)} of your ${sign}${sep.total.toFixed(2)} stroke gap — carrying ${am.avgTeeCarry} yds vs. ${pro.avgTeeCarry} yds leaves an average ${am.avgApproachDist}-yd approach instead of ${pro.avgApproachDist} yds.`;
  }
  if (top.key === "app") {
    return `Approach dispersion drives ${topSign}${top.val.toFixed(2)} of your ${sign}${sep.total.toFixed(2)} stroke gap — hitting from ${am.avgApproachDist} yds yields ${am.girPct.toFixed(0)}% greens in regulation vs. ${pro.girPct.toFixed(0)}% for the pro.`;
  }
  return `${top.label} accounts for ${topSign}${top.val.toFixed(2)} of your ${sign}${sep.total.toFixed(2)} stroke gap (${am.avgScore.toFixed(2)} avg vs. ${pro.avgScore.toFixed(2)} for ${pro.name}).`;
}

/**
 * Simulate `nPlays` (default 100) side-by-side plays of `hole` for `amateur` vs `pro`.
 * Pure and deterministic for a given `seed`.
 */
export function simulateHole(
  hole: HoleDef,
  amateur: BagProfile,
  pro: BagProfile,
  seed = 205,
  nPlays = 100,
): SimulationReport {
  const rngAm = mulberry32(seed);
  const rngPro = mulberry32((seed ^ 0x9e3779b9) >>> 0);

  const amPlays: PlayResult[] = [];
  const proPlays: PlayResult[] = [];
  for (let i = 0; i < nPlays; i++) {
    amPlays.push(simulateOnePlay(hole, amateur, i, rngAm));
    proPlays.push(simulateOnePlay(hole, pro, i, rngPro));
  }

  const amSum = summarizeSide(hole, amateur.name, amPlays);
  const proSum = summarizeSide(hole, pro.name, proPlays);

  // Stroke separation = pro SG - amateur SG (positive means amateur loses strokes to pro)
  const ott = r2(proSum.avgSg.ott - amSum.avgSg.ott);
  const app = r2(proSum.avgSg.app - amSum.avgSg.app);
  const arg = r2(proSum.avgSg.arg - amSum.avgSg.arg);
  const putt = r2(proSum.avgSg.putt - amSum.avgSg.putt);
  const total = r2(amSum.avgScore - proSum.avgScore);

  const separation: SeparationBreakdown = { total, ott, app, arg, putt };
  const takeaway = buildTakeaway(hole, amSum, proSum, separation);

  return {
    holeId: hole.id,
    seed,
    nPlays,
    amateur: amSum,
    pro: proSum,
    separation,
    takeaway,
  };
}
