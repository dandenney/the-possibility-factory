import { slugify } from "./parse.ts";
import {
  CLUB_LABEL,
  CLUB_ORDER,
  MISS_LABEL,
  type BlowupHole,
  type ClubBreakdown,
  type ClubId,
  type FocusRecommendation,
  type HoleTimeline,
  type MissTag,
  type RoundRecord,
  type RoundWrapUp,
  type ScorecardHole,
  type ScorecardImport,
} from "./types.ts";

function buildGolfRoundSnippet(wrap: Omit<RoundWrapUp, "golfRoundSnippet">): string {
  const venueSlug = slugify(wrap.course);
  const scoredAll = wrap.scoredHoles === wrap.holesPlayed && wrap.totalScore !== null;
  const holeScores = scoredAll ? wrap.holes.map((h) => h.score ?? h.par) : null;

  const lines: string[] = [
    "{",
    "  id: /* next sequential id */,",
    '  player: "dan",',
    `  date: "${wrap.date}",`,
    `  venueSlug: "${venueSlug}",`,
    '  format: "stroke",',
    `  holesPlayed: ${wrap.holesPlayed},`,
  ];
  if (wrap.tees) {
    lines.push(`  tees: "${wrap.tees}",`);
  }
  lines.push(`  par: ${wrap.totalPar},`);
  if (wrap.totalScore !== null) {
    lines.push(`  score: ${wrap.totalScore},`);
  }
  if (holeScores) {
    lines.push(`  holes: [${holeScores.join(", ")}],`);
  }
  if (wrap.girHit !== null && wrap.girOf !== null) {
    lines.push(`  gir: { hit: ${wrap.girHit}, of: ${wrap.girOf} },`);
  }
  const topFocus = wrap.sessionFocus[0]?.title ?? `${wrap.totalShots} full shots taped`;
  lines.push(`  note: "${topFocus.replace(/"/g, '\\"')}.",`);
  lines.push("},");
  return lines.join("\n");
}

function buildSessionFocus(
  clubBreakdowns: ClubBreakdown[],
  blowups: BlowupHole[],
  totalShots: number,
  penaltyCount: number,
): FocusRecommendation[] {
  const recs: FocusRecommendation[] = [];

  // 1. Most frequent non-pure club miss pattern
  const worstClub = [...clubBreakdowns]
    .filter((c) => c.missCount > 0)
    .sort((a, b) => b.missCount - a.missCount)[0];

  if (worstClub && worstClub.dominantMiss) {
    const missName = MISS_LABEL[worstClub.dominantMiss];
    const missCount = worstClub.misses[worstClub.dominantMiss] ?? worstClub.missCount;
    const drillByMiss: Record<MissTag, string> = {
      slice: "Face-to-path closure drill on SkyTrak: start the ball right of target and turn it back left before chasing speed.",
      push: "Check setup alignment and release through impact — keep clubface square to path on half-swing rehearsals.",
      pull: "Check upper-body rotation at transition so the path stays from the inside instead of coming over the top.",
      hook: "Check grip strength and lead-wrist extension through impact to quiet the big left miss.",
      thin: "Low-point control with a towel or tape 2 inches behind the ball; feel chest over the ball through strike.",
      fat: "Weight shift to lead foot before impact — strike the ball first and clip turf in front of the ball.",
      short: "Confirm real stock carry on the launch monitor and take one more club on the course.",
      long: "Dial in 3/4 control swings so fliers and adrenaline don't sail the back edge.",
      penalty: "Pick a conservative start line and club that takes OB/water out of play off the tee.",
      pure: "Keep grooving this stock swing.",
    };
    const phraseByMiss: Record<MissTag, string> = {
      slice: "right-side slice",
      push: "push right",
      pull: "pull left",
      hook: "left hook",
      thin: "thin contact",
      fat: "heavy / fat contact",
      short: "short carry",
      long: "long miss",
      penalty: "penalty trouble",
      pure: "stock strike",
    };
    recs.push({
      title: `${CLUB_LABEL[worstClub.club]}: quiet the ${phraseByMiss[worstClub.dominantMiss]}`,
      evidence: `${worstClub.missCount} of ${worstClub.shots} taped ${CLUB_LABEL[worstClub.club]} shots missed (${missCount}× ${missName}).`,
      drill: drillByMiss[worstClub.dominantMiss],
    });
  }

  // 2. Contact quality (fat + thin) across the whole bag
  let fatCount = 0;
  let thinCount = 0;
  for (const c of clubBreakdowns) {
    fatCount += c.misses.fat ?? 0;
    thinCount += c.misses.thin ?? 0;
  }
  const contactMisses = fatCount + thinCount;
  if (contactMisses >= 2) {
    recs.push({
      title: "Low-point & strike consistency",
      evidence: `${contactMisses} contact misses logged across the round (${fatCount} fat, ${thinCount} thin).`,
      drill: "Spend the first 15 minutes of the next GOLFTEC bay session on 9-to-3 wedge/8-iron low-point strikes before full swings.",
    });
  }

  // 3. Blow-up hole containment / penalties
  if (blowups.length > 0 || penaltyCount >= 2) {
    const tax = blowups.reduce((sum, b) => sum + b.taxAboveDouble, 0);
    const holeList = blowups.map((b) => `#${b.hole}`).join(", ");
    recs.push({
      title: "Blow-up hole damage control",
      evidence:
        blowups.length > 0
          ? `${blowups.length} blow-up hole${blowups.length === 1 ? "" : "s"} (${holeList}) added ${tax > 0 ? `${tax} strokes above double bogey` : `${penaltyCount} penalties`}.`
          : `${penaltyCount} penalty strokes recorded on tape.`,
      drill: "Practice a dedicated punch-out / safe-club recovery shot so one bad swing never compounds into a triple.",
    });
  }

  if (recs.length === 0) {
    recs.push({
      title: totalShots > 0 ? "Keep building the shot sample" : "Record full shots on the course",
      evidence:
        totalShots > 0
          ? `${totalShots} shots taped with no single miss pattern dominating yet.`
          : "No shots taped yet in this round.",
      drill: "Tag club + miss after each full swing to surface reliable trends over 2–3 rounds.",
    });
  }

  return recs.slice(0, 3);
}

export function buildWrapUp(round: RoundRecord, scorecard?: ScorecardImport): RoundWrapUp {
  const cardByHole = new Map<number, ScorecardHole>();
  if (scorecard) {
    for (const h of scorecard.holes) {
      cardByHole.set(h.hole, h);
    }
  }

  const holes: HoleTimeline[] = [];
  const blowupHoles: BlowupHole[] = [];
  let totalPar = 0;
  let totalScore = 0;
  let scoredHoles = 0;
  let totalPutts = 0;
  let puttsHoles = 0;
  let girHit = 0;
  let girOf = 0;
  let penaltyCount = 0;

  for (let h = 1; h <= round.holesPlayed; h++) {
    const card = cardByHole.get(h);
    const par = card?.par ?? round.pars[h - 1] ?? 4;
    const score = card?.score ?? round.scores[h - 1] ?? null;
    const toPar = score !== null ? score - par : null;
    const holeShots = round.shots
      .filter((s) => s.hole === h)
      .sort((a, b) => a.shotOnHole - b.shotOnHole || a.timestamp.localeCompare(b.timestamp));

    const shotPenalties = holeShots.filter((s) => s.miss === "penalty").length;
    const holePenalties = Math.max(card?.penalties ?? 0, shotPenalties);
    penaltyCount += holePenalties;

    totalPar += par;
    if (score !== null) {
      totalScore += score;
      scoredHoles += 1;
    }
    if (typeof card?.putts === "number") {
      totalPutts += card.putts;
      puttsHoles += 1;
    }
    if (typeof card?.gir === "boolean") {
      girOf += 1;
      if (card.gir) girHit += 1;
    }

    let isBlowup = false;
    let blowupReason: string | null = null;
    if (toPar !== null && toPar >= 3) {
      isBlowup = true;
      blowupReason = `+${toPar} (${score} on par ${par})`;
    } else if (toPar === null && (holePenalties > 0 || holeShots.length >= 4)) {
      isBlowup = true;
      blowupReason = holePenalties > 0 ? `${holePenalties} penalty` : `${holeShots.length} full shots taped`;
    }

    if (isBlowup) {
      const taxAboveDouble = toPar !== null ? Math.max(0, toPar - 2) : 0;
      const missNotes = holeShots
        .filter((s) => s.miss && s.miss !== "pure")
        .map((s) => `${s.club ? CLUB_LABEL[s.club] : "Shot"} ${MISS_LABEL[s.miss!]}`)
        .slice(0, 2)
        .join(" → ");
      blowupHoles.push({
        hole: h,
        par,
        score,
        overPar: toPar,
        taxAboveDouble,
        shotCount: holeShots.length,
        summary: missNotes || blowupReason || "Compounded misses",
      });
    }

    holes.push({
      hole: h,
      par,
      score,
      toPar,
      putts: card?.putts ?? null,
      gir: card?.gir ?? null,
      fir: card?.fir ?? null,
      penalties: holePenalties,
      isBlowup,
      blowupReason,
      shots: holeShots,
    });
  }

  // Club miss breakdowns
  const clubMap = new Map<ClubId, ClubBreakdown>();
  let taggedOutcomeCount = 0;
  let pureTotal = 0;

  for (const shot of round.shots) {
    if (shot.miss) {
      taggedOutcomeCount += 1;
      if (shot.miss === "pure") pureTotal += 1;
    }
    if (!shot.club) continue;
    let entry = clubMap.get(shot.club);
    if (!entry) {
      entry = {
        club: shot.club,
        shots: 0,
        pureCount: 0,
        missCount: 0,
        penaltyCount: 0,
        misses: {},
        dominantMiss: null,
      };
      clubMap.set(shot.club, entry);
    }
    entry.shots += 1;
    if (shot.miss === "pure") {
      entry.pureCount += 1;
    } else if (shot.miss) {
      entry.missCount += 1;
      if (shot.miss === "penalty") entry.penaltyCount += 1;
      entry.misses[shot.miss] = (entry.misses[shot.miss] ?? 0) + 1;
    }
  }

  const clubBreakdowns = [...clubMap.values()]
    .map((entry) => {
      let dominant: MissTag | null = null;
      let maxCount = 0;
      for (const [tag, count] of Object.entries(entry.misses) as [MissTag, number][]) {
        if (count > maxCount) {
          maxCount = count;
          dominant = tag;
        }
      }
      return { ...entry, dominantMiss: dominant };
    })
    .sort((a, b) => b.shots - a.shots || CLUB_ORDER.indexOf(a.club) - CLUB_ORDER.indexOf(b.club));

  const totalOverParOnBlowups = blowupHoles.reduce((sum, b) => sum + (b.overPar ?? 0), 0);
  const taxAboveDouble = blowupHoles.reduce((sum, b) => sum + b.taxAboveDouble, 0);
  const finalScore = scoredHoles > 0 ? totalScore : null;
  const finalToPar = scoredHoles === round.holesPlayed && finalScore !== null ? finalScore - totalPar : null;

  const sessionFocus = buildSessionFocus(
    clubBreakdowns,
    blowupHoles,
    round.shots.length,
    penaltyCount,
  );

  const partial: Omit<RoundWrapUp, "golfRoundSnippet"> = {
    course: round.course || scorecard?.course || "Untitled Round",
    tees: round.tees || scorecard?.tees || "",
    date: round.date || scorecard?.date || new Date().toISOString().slice(0, 10),
    holesPlayed: round.holesPlayed,
    scorecardSource: scorecard?.source ?? null,
    totalShots: round.shots.length,
    voiceCount: round.shots.filter((s) => s.kind === "voice").length,
    videoCount: round.shots.filter((s) => s.kind === "video").length,
    noteCount: round.shots.filter((s) => s.kind === "note").length,
    scoredHoles,
    totalPar,
    totalScore: finalScore,
    toPar: finalToPar,
    totalPutts: puttsHoles > 0 ? totalPutts : null,
    girHit: girOf > 0 ? girHit : null,
    girOf: girOf > 0 ? girOf : null,
    pureRate: taggedOutcomeCount > 0 ? Math.round((pureTotal / taggedOutcomeCount) * 100) : null,
    penaltyCount,
    holes,
    clubBreakdowns,
    blowupTax: {
      holes: blowupHoles,
      totalOverPar: totalOverParOnBlowups,
      taxAboveDouble,
      scoreIfCappedAtDouble:
        finalScore !== null && taxAboveDouble > 0 ? finalScore - taxAboveDouble : finalScore,
    },
    sessionFocus,
  };

  return {
    ...partial,
    golfRoundSnippet: buildGolfRoundSnippet(partial),
  };
}
