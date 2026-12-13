import type { RoundRecord, ScorecardHole, ScorecardImport } from "./types.ts";

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseBool(raw: string | undefined): boolean | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (["1", "true", "yes", "y", "hit", "✓", "x"].includes(v)) return true;
  if (["0", "false", "no", "n", "miss", "-"].includes(v)) return false;
  return undefined;
}

function parseIntOpt(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(n) ? n : undefined;
}

function parseScorecardJson(text: string, source: string): ScorecardImport {
  const raw = JSON.parse(text) as Record<string, unknown>;
  const holes: ScorecardHole[] = [];

  if (Array.isArray(raw.holes)) {
    const parsArr = Array.isArray(raw.pars) ? raw.pars : [];
    raw.holes.forEach((item, idx) => {
      if (typeof item === "number") {
        const parVal = typeof parsArr[idx] === "number" ? (parsArr[idx] as number) : undefined;
        holes.push({ hole: idx + 1, score: item, par: parVal });
      } else if (item && typeof item === "object") {
        const h = item as Record<string, unknown>;
        const holeNum = typeof h.hole === "number" ? h.hole : idx + 1;
        holes.push({
          hole: holeNum,
          par: typeof h.par === "number" ? h.par : undefined,
          score: typeof h.score === "number" ? h.score : typeof h.strokes === "number" ? h.strokes : undefined,
          putts: typeof h.putts === "number" ? h.putts : undefined,
          gir: typeof h.gir === "boolean" ? h.gir : undefined,
          fir: typeof h.fir === "boolean" ? h.fir : typeof h.fairway === "boolean" ? h.fairway : undefined,
          penalties: typeof h.penalties === "number" ? h.penalties : undefined,
        });
      }
    });
  } else if (Array.isArray(raw.scores)) {
    const parsArr = Array.isArray(raw.pars) ? raw.pars : [];
    raw.scores.forEach((item, idx) => {
      if (typeof item === "number") {
        const parVal = typeof parsArr[idx] === "number" ? (parsArr[idx] as number) : undefined;
        holes.push({ hole: idx + 1, score: item, par: parVal });
      }
    });
  }

  return {
    source,
    course: typeof raw.course === "string" ? raw.course : undefined,
    date: typeof raw.date === "string" ? raw.date : undefined,
    tees: typeof raw.tees === "string" ? raw.tees : undefined,
    holes: holes.filter((h) => h.hole >= 1 && h.hole <= 18),
  };
}

function parseScorecardCsv(text: string, source: string): ScorecardImport {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error("Scorecard CSV needs a header row and at least one hole row.");
  }

  const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, ""));
  const col = (...candidates: string[]): number =>
    headers.findIndex((h) => candidates.includes(h));

  const iHole = col("hole", "holenumber", "holeno", "no");
  const iPar = col("par");
  const iScore = col("score", "strokes", "gross", "total");
  const iPutts = col("putts", "putt");
  const iGir = col("gir", "greeninregulation", "green");
  const iFir = col("fir", "fairway", "fairwayhit");
  const iPen = col("penalties", "penalty", "pen");
  const iCourse = col("course", "venue");
  const iDate = col("date", "playedon");
  const iTees = col("tees", "tee");

  if (iHole < 0 && iScore < 0) {
    throw new Error("Scorecard CSV must include at least a Hole or Score column.");
  }

  let course: string | undefined;
  let date: string | undefined;
  let tees: string | undefined;
  const holes: ScorecardHole[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cells = parseCsvLine(lines[r]!);
    const holeVal = iHole >= 0 ? parseIntOpt(cells[iHole]) : r;
    if (!holeVal || holeVal < 1 || holeVal > 18) continue;

    if (!course && iCourse >= 0 && cells[iCourse]) course = cells[iCourse];
    if (!date && iDate >= 0 && cells[iDate]) date = cells[iDate];
    if (!tees && iTees >= 0 && cells[iTees]) tees = cells[iTees];

    holes.push({
      hole: holeVal,
      par: iPar >= 0 ? parseIntOpt(cells[iPar]) : undefined,
      score: iScore >= 0 ? parseIntOpt(cells[iScore]) : undefined,
      putts: iPutts >= 0 ? parseIntOpt(cells[iPutts]) : undefined,
      gir: iGir >= 0 ? parseBool(cells[iGir]) : undefined,
      fir: iFir >= 0 ? parseBool(cells[iFir]) : undefined,
      penalties: iPen >= 0 ? parseIntOpt(cells[iPen]) : undefined,
    });
  }

  return { source, course, date, tees, holes };
}

export function parseScorecard(text: string, source = "scorecard"): ScorecardImport {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Scorecard file is empty.");
  }
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return parseScorecardJson(trimmed, source);
  }
  return parseScorecardCsv(trimmed, source);
}

export function mergeScorecard(round: RoundRecord, card: ScorecardImport): RoundRecord {
  const maxHole = Math.max(round.holesPlayed, ...card.holes.map((h) => h.hole));
  const holesPlayed: 9 | 18 = maxHole > 9 ? 18 : 9;
  const pars = Array.from({ length: holesPlayed }, (_, i) => round.pars[i] ?? 4);
  const scores = Array.from({ length: holesPlayed }, (_, i) => round.scores[i] ?? null);

  for (const h of card.holes) {
    const idx = h.hole - 1;
    if (idx >= 0 && idx < holesPlayed) {
      if (typeof h.par === "number" && h.par >= 3 && h.par <= 6) {
        pars[idx] = h.par;
      }
      if (typeof h.score === "number" && h.score >= 1 && h.score <= 15) {
        scores[idx] = h.score;
      }
    }
  }

  return {
    ...round,
    course: round.course || card.course || "Untitled Round",
    tees: round.tees || card.tees || "",
    date: round.date || card.date || new Date().toISOString().slice(0, 10),
    holesPlayed,
    pars,
    scores,
  };
}
