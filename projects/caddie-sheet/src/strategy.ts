import { sortClubs } from "./bag.ts";
import type {
  BagClub,
  ClubFrequency,
  CourseBundle,
  HoleData,
  HoleHazard,
  HolePlan,
  PlayerBag,
  RoundSummary,
  ShotStep,
} from "./types.ts";

const FALLBACK_CLUB: BagClub = {
  id: "wedge",
  label: "Partial Wedge",
  short: "Wdg",
  carry: 55,
  offTee: false,
};

/**
 * Compute plays-like yardage using GolfKit's 1 yd per 3 ft elevation rule
 * plus thin-air altitude adjustment (~2% shorter effective yardage per 1,000 ft above sea level).
 */
export function computePlaysLike(
  yards: number,
  elevationNetFeet = 0,
  altitudeFeet = 0,
): { playsLikeYards: number; elevationDeltaYards: number; altitudeDeltaYards: number } {
  const elevationDeltaYards = Math.round(elevationNetFeet / 3);
  // Thin air makes the ball fly ~2% farther per 1,000 ft -> effective yardage plays ~2% shorter.
  const altitudeFactor = altitudeFeet > 500 ? -Math.min(0.14, (altitudeFeet / 1000) * 0.02) : 0;
  const altitudeDeltaYards = Math.round(yards * altitudeFactor);
  const playsLikeYards = Math.max(40, yards + elevationDeltaYards + altitudeDeltaYards);
  return { playsLikeYards, elevationDeltaYards, altitudeDeltaYards };
}

/** Pick the club whose carry best matches targetYards. */
export function pickClub(
  clubs: BagClub[],
  targetYards: number,
  opts: { teeShot?: boolean; preferLonger?: boolean } = {},
): BagClub {
  const sorted = sortClubs(clubs);
  if (sorted.length === 0) return FALLBACK_CLUB;

  const carryOf = (c: BagClub) => (opts.teeShot ? (c.teeCarry ?? c.carry) : c.carry);
  const shortest = sorted[sorted.length - 1]!;
  if (targetYards <= carryOf(shortest) - 12) {
    return {
      ...shortest,
      label: `Feel ${shortest.label}`,
      short: `${shortest.short}*`,
    };
  }

  let best = sorted[0]!;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const club of sorted) {
    const c = carryOf(club);
    const diff = c - targetYards;
    // Slight preference for enough club when hazards sit short.
    const penalty = opts.preferLonger && diff < -2 ? Math.abs(diff) * 1.8 : Math.abs(diff);
    if (penalty < bestScore) {
      bestScore = penalty;
      best = club;
    }
  }
  return best;
}

function hazardInLandingZone(hazard: HoleHazard, shotCarry: number): boolean {
  // Landing zone spans ~12 yds short to ~15 yds long (rollout) of stock carry.
  const zoneMin = shotCarry - 12;
  const zoneMax = shotCarry + 15;
  return hazard.reachYards <= zoneMax && hazard.carryYards >= zoneMin;
}

function formatHazardAlert(h: HoleHazard, shotCarry: number): string {
  const label = h.kind === "water" ? "Water" : h.kind === "bunker" ? "Bunker" : "Hazard";
  const side = h.side ? ` ${h.side}` : "";
  if (h.carryYards > shotCarry && h.reachYards <= shotCarry + 15) {
    return `${label}${side} at ${h.reachYards}–${h.carryYards} yds (need ${h.carryYards + 5} to clear)`;
  }
  if (h.reachYards <= shotCarry + 12 && h.carryYards <= shotCarry) {
    return `${label}${side} (${h.reachYards}–${h.carryYards} yds) — stock carry clears by ${shotCarry - h.carryYards} yds`;
  }
  return `${label}${side} at ${h.reachYards}–${h.carryYards} yds`;
}

function pickTeeClub(hole: HoleData, sorted: BagClub[], playsLike: number): { club: BagClub; note?: string } {
  const teeClubs = sorted.filter((c) => c.offTee !== false);
  const longest = teeClubs[0] ?? sorted[0] ?? FALLBACK_CLUB;
  const longestCarry = longest.teeCarry ?? longest.carry;

  // Check if longest club runs into a water/penalty hazard or leaves an awkward sub-55 yd pitch on a short par 4.
  const waterHazards = hole.hazards.filter((h) => h.kind === "water" || h.kind === "penalty");
  const driverHitsWater = waterHazards.some((h) => hazardInLandingZone(h, longestCarry));

  if (driverHitsWater && teeClubs.length > 1) {
    for (let i = 1; i < Math.min(teeClubs.length, 4); i++) {
      const candidate = teeClubs[i]!;
      const c = candidate.teeCarry ?? candidate.carry;
      const hitsWater = waterHazards.some((h) => hazardInLandingZone(h, c));
      if (!hitsWater && playsLike - c <= longestCarry) {
        return {
          club: candidate,
          note: `Club down off tee to stay short of water`,
        };
      }
    }
  }

  // Short par 4 where driver leaves < 55 yds and a 5W/hybrid leaves a clean full wedge (80–115 yds).
  const fullWedge = sorted.find((c) => c.carry >= 80 && c.carry <= 115);
  if (hole.par === 4 && playsLike - longestCarry < 55 && playsLike - longestCarry > 15 && fullWedge && teeClubs.length > 1) {
    for (let i = 1; i < Math.min(teeClubs.length, 3); i++) {
      const candidate = teeClubs[i]!;
      const c = candidate.teeCarry ?? candidate.carry;
      const rem = playsLike - c;
      if (rem >= 75 && rem <= 120) {
        return {
          club: candidate,
          note: `Position tee shot for a full ${fullWedge.short} (${rem} yds)`,
        };
      }
    }
  }

  return { club: longest };
}

function buildGreenNote(hole: HoleData): string | undefined {
  const parts: string[] = [];
  if (hole.greenDepthYards) {
    parts.push(`${hole.greenDepthYards} yd deep`);
  }
  const slope = hole.greenSlope;
  if (slope) {
    const pct = slope.slopePercent !== undefined ? `${slope.slopePercent.toFixed(1)}%` : "";
    const dir = slope.fallDirection ? `tilts ${slope.fallDirection}` : "";
    const summary = [dir, pct].filter(Boolean).join(" ");
    if (summary) parts.push(summary);
    if (slope.tierHint) parts.push(slope.tierHint);
    else if (slope.hint) parts.push(slope.hint);
  }
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

export function planHole(hole: HoleData, bag: PlayerBag, altitudeFeet = 0): HolePlan {
  const sorted = sortClubs(bag.clubs);
  const { playsLikeYards, elevationDeltaYards, altitudeDeltaYards } = computePlaysLike(
    hole.yards,
    hole.elevationNetFeet ?? 0,
    altitudeFeet,
  );

  const steps: ShotStep[] = [];
  const hazardAlerts: string[] = [];
  const greenNote = buildGreenNote(hole);

  if (hole.par <= 3) {
    const frontDanger = hole.hazards.some(
      (h) => (h.kind === "water" || h.kind === "penalty") && h.carryYards >= playsLikeYards - 30 && h.reachYards <= playsLikeYards,
    );
    const club = pickClub(sorted, playsLikeYards, { teeShot: true, preferLonger: frontDanger });
    const carry = club.teeCarry ?? club.carry;
    steps.push({
      label: "Tee",
      club,
      targetYards: playsLikeYards,
      remainingYards: Math.max(0, playsLikeYards - carry),
      note: frontDanger ? "Take enough club to clear front trouble" : undefined,
    });
    for (const h of hole.hazards) {
      if (h.reachYards <= playsLikeYards + 20 && h.carryYards >= playsLikeYards - 55) {
        hazardAlerts.push(formatHazardAlert(h, carry));
      }
    }
  } else if (hole.par === 4) {
    const teePick = pickTeeClub(hole, sorted, playsLikeYards);
    const teeCarry = teePick.club.teeCarry ?? teePick.club.carry;
    const rem = Math.max(0, playsLikeYards - teeCarry);
    steps.push({
      label: "Tee",
      club: teePick.club,
      targetYards: teeCarry,
      remainingYards: rem,
      note: teePick.note,
    });
    for (const h of hole.hazards) {
      if (hazardInLandingZone(h, teeCarry)) {
        hazardAlerts.push(formatHazardAlert(h, teeCarry));
      }
    }
    if (rem > 15) {
      const greenSideDanger = hole.hazards.some(
        (h) => h.kind === "water" && h.reachYards >= playsLikeYards - 40,
      );
      const approach = pickClub(sorted, rem, { preferLonger: greenSideDanger });
      steps.push({
        label: "Approach",
        club: approach,
        targetYards: rem,
        remainingYards: Math.max(0, rem - approach.carry),
      });
    }
  } else {
    // Par 5 (or 6): Tee -> 2nd / Layup -> Approach
    const teePick = pickTeeClub(hole, sorted, playsLikeYards);
    const teeCarry = teePick.club.teeCarry ?? teePick.club.carry;
    const afterTee = Math.max(0, playsLikeYards - teeCarry);
    steps.push({
      label: "Tee",
      club: teePick.club,
      targetYards: teeCarry,
      remainingYards: afterTee,
      note: teePick.note,
    });
    for (const h of hole.hazards) {
      if (hazardInLandingZone(h, teeCarry)) {
        hazardAlerts.push(formatHazardAlert(h, teeCarry));
      }
    }

    const longestFairway = sorted.find((c) => !/driver|^dr$/i.test(c.label) && c.id !== "driver") ?? sorted[0] ?? FALLBACK_CLUB;
    if (afterTee <= longestFairway.carry + 10) {
      const second = pickClub(sorted, afterTee);
      steps.push({
        label: "2nd",
        club: second,
        targetYards: afterTee,
        remainingYards: Math.max(0, afterTee - second.carry),
        note: "Reachable in two",
      });
    } else {
      // Lay up to favorite full wedge (~95 yds) if reachable, otherwise hit longest fairway club.
      const idealApproach = 95;
      const layupTarget = Math.max(80, afterTee - idealApproach);
      const layupClub =
        layupTarget <= longestFairway.carry + 8
          ? pickClub(
              sorted.filter((c) => c.id !== "driver" && !/driver|^dr$/i.test(c.label)),
              layupTarget,
            )
          : longestFairway;
      const afterLayup = Math.max(0, afterTee - layupClub.carry);
      steps.push({
        label: "Layup",
        club: layupClub,
        targetYards: layupClub.carry,
        remainingYards: afterLayup,
        note: `Leaves ${afterLayup} yds in`,
      });
      if (afterLayup > 15) {
        const approach = pickClub(sorted, afterLayup);
        steps.push({
          label: "Approach",
          club: approach,
          targetYards: afterLayup,
          remainingYards: Math.max(0, afterLayup - approach.carry),
        });
      }
    }
  }

  const hasWaterAlert = hole.hazards.some((h) => (h.kind === "water" || h.kind === "penalty")) && hazardAlerts.length > 0;
  const steepGreen = (hole.greenSlope?.slopePercent ?? 0) >= 3.2;
  const dangerLevel: HolePlan["dangerLevel"] =
    hasWaterAlert || (hole.strokeIndex !== undefined && hole.strokeIndex <= 3)
      ? "danger"
      : hazardAlerts.length > 0 || steepGreen || Math.abs(elevationDeltaYards) >= 10
        ? "caution"
        : "green";

  const clubChain = steps.map((s) => s.club.short).join(" → ");
  const elevTag =
    elevationDeltaYards >= 5
      ? `plays +${elevationDeltaYards} uphill`
      : elevationDeltaYards <= -5
        ? `plays ${elevationDeltaYards} downhill`
        : "";
  const primaryNote = steps.find((s) => s.note)?.note ?? hazardAlerts[0] ?? greenNote ?? "Center of the fairway";
  const caddieCall = [clubChain, elevTag, primaryNote].filter(Boolean).join(" · ");

  return {
    hole,
    playsLikeYards,
    elevationDeltaYards,
    altitudeDeltaYards,
    steps,
    hazardAlerts,
    greenNote,
    caddieCall,
    dangerLevel,
  };
}

export function summarizeRound(plans: HolePlan[], _course: CourseBundle): RoundSummary {
  let totalPar = 0;
  let totalYards = 0;
  let totalPlaysLike = 0;
  let totalStrokes = 0;
  const freq = new Map<string, ClubFrequency>();

  for (const plan of plans) {
    totalPar += plan.hole.par;
    totalYards += plan.hole.yards;
    totalPlaysLike += plan.playsLikeYards;
    totalStrokes += plan.hole.strokesReceived ?? 0;

    for (const step of plan.steps) {
      const key = step.club.id;
      const existing = freq.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.holes.includes(plan.hole.hole)) existing.holes.push(plan.hole.hole);
      } else {
        freq.set(key, { club: step.club, count: 1, holes: [plan.hole.hole] });
      }
    }
  }

  const clubUsage = [...freq.values()].sort((a, b) => b.count - a.count || b.club.carry - a.club.carry);
  const toughestHoles = [...plans]
    .sort((a, b) => (a.hole.strokeIndex ?? 99) - (b.hole.strokeIndex ?? 99))
    .slice(0, 3);

  return {
    totalPar,
    totalYards,
    totalPlaysLike,
    totalStrokes,
    clubUsage,
    toughestHoles,
  };
}
