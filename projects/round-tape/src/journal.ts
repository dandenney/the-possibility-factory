import { parseShotNote } from "./parse.ts";
import type { ClubId, MissTag, RoundRecord, ShotRecord } from "./types.ts";

export function blankRound(now = new Date()): RoundRecord {
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return {
    schema: "round-tape/v1",
    id: crypto.randomUUID(),
    date: localDate.toISOString().slice(0, 10),
    course: "",
    tees: "",
    holesPlayed: 9,
    pars: Array(9).fill(4),
    scores: Array(9).fill(null),
    notes: "",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    shots: [],
  };
}

export function nextShotNumber(round: RoundRecord, hole: number) {
  const numbers = round.shots.filter((s) => s.hole === hole).map((s) => s.shotOnHole);
  return Math.max(0, ...numbers) + 1;
}

export function newShot(round: RoundRecord, hole: number, text: string): ShotRecord {
  return {
    id: crypto.randomUUID(),
    hole,
    shotOnHole: nextShotNumber(round, hole),
    timestamp: new Date().toISOString(),
    kind: "note",
    transcript: text.trim(),
    ...parseShotNote(text),
  };
}

// Re-parse corrections without overwriting explicit club or outcome choices.
export function editShot(shot: ShotRecord, text: string, club?: ClubId, miss?: MissTag): ShotRecord {
  const previous = parseShotNote(shot.transcript);
  const next = parseShotNote(text);
  return {
    ...shot,
    transcript: text.trim(),
    club: club !== shot.club || club !== previous.club ? club : next.club,
    miss: miss !== shot.miss || miss !== previous.miss ? miss : next.miss,
    yardage: next.yardage ?? (previous.yardage ? undefined : shot.yardage),
  };
}

export function resizeRound(round: RoundRecord, count: 9 | 18): RoundRecord {
  if (count === 9 && (round.shots.some((s) => s.hole > 9) || round.scores.slice(9).some((s) => s != null))) {
    throw new Error("Keep 18 holes to preserve your back nine.");
  }
  return {
    ...round,
    holesPlayed: count,
    pars: Array.from({ length: count }, (_, i) => round.pars[i] ?? 4),
    scores: Array.from({ length: count }, (_, i) => round.scores[i] ?? null),
  };
}
