import type { ClubId, MissTag } from "./types.ts";

export interface ParsedShotNote {
  club?: ClubId;
  miss?: MissTag;
  yardage?: number;
}

const CLUB_PATTERNS: readonly [ClubId, RegExp][] = [
  ["driver", /\b(driver|big\s*dog|1\s*wood|dr)\b/i],
  ["3w", /\b(3\s*wood|three\s*wood|3w)\b/i],
  ["5w", /\b(5\s*wood|five\s*wood|5w)\b/i],
  ["hybrid", /\b(hybrid|rescue|hy|[345]\s*hybrid)\b/i],
  ["4i", /\b(4\s*iron|four\s*iron|4i|with\s+the\s+(?:4|four)|(?:4|four)\s+off\s+the\s+(?:tee|tea))\b/i],
  ["5i", /\b(5\s*iron|five\s*iron|5i|with\s+the\s+(?:5|five)|(?:5|five)\s+off\s+the\s+(?:tee|tea))\b/i],
  ["6i", /\b(6\s*iron|six\s*iron|6i|with\s+the\s+(?:6|six)|(?:6|six)\s+off\s+the\s+(?:tee|tea))\b/i],
  ["7i", /\b(7\s*iron|seven\s*iron|7i|with\s+the\s+(?:7|seven)|(?:7|seven)\s+off\s+the\s+(?:tee|tea))\b/i],
  ["8i", /\b(8\s*iron|(?:eight|ate)\s*iron|8i|with\s+the\s+(?:8|eight)|(?:8|eight)\s+off\s+the\s+(?:tee|tea))\b/i],
  ["9i", /\b(9\s*iron|nine\s*iron|9i|with\s+the\s+(?:9|nine)|(?:9|nine)\s+off\s+the\s+(?:tee|tea))\b/i],
  ["pw", /\b(pitching\s*wedge|p\s*wedge|pw)\b/i],
  ["gw", /\b(gap\s*wedge|approach\s*wedge|50\s*degree|52\s*degree|gw|aw)\b/i],
  ["sw", /\b(sand\s*wedge|sandwich|54\s*degree|56\s*degree|sw)\b/i],
  ["lw", /\b(lob\s*wedge|58\s*degree|60\s*degree|lw)\b/i],
  ["putter", /\b(putter|putt(?:ed|ing)?)\b/i],
];

const MISS_PATTERNS: readonly [MissTag, RegExp][] = [
  [
    "penalty",
    /(?:\b(?:ob|out\s+of\s+bounds|lost\s+ball|penalty|drop|re\s*tee)\b|(?<!\b(?:over|cleared|past|above|across)\s+(?:the\s+)?)\b(?:water|pond|hazard)\b)/i,
  ],
  ["fat", /\b(fat|chunk(?:ed|y)?|heavy|duff(?:ed)?|flub(?:bed)?|behind\s+it|stuck\s+in\s+the\s+turf)\b/i],
  ["thin", /\b(thin(?:ned)?|blade(?:d)?|skull(?:ed)?|top(?:ped)?|worm\s*burner)\b/i],
  ["slice", /\b(slice(?:d)?|leak(?:ed|ing)?\s+right|faded?\s+(?:hard\s+)?right|banana|way\s+right|blocked?\s+right)\b/i],
  ["hook", /\b(hook(?:ed)?|snap\s*hook|duck\s*hook|over\s*drew)\b/i],
  ["pull", /\b(pull(?:ed)?(?:\s+left)?|yank(?:ed)?\s+left|tugged?\s+left)\b/i],
  ["hook", /\b(way\s+left)\b/i],
  ["push", /\b(push(?:ed)?(?:\s+right)?|block(?:ed)?)\b/i],
  ["short", /\b(came\s+up\s+short|left\s+it\s+short|short\s+of\s+the\s+green|short\s+bunker|under\s*clubbed)\b/i],
  ["long", /\b(over\s+the\s+green|flew\s+the\s+green|too\s+long|airmailed|back\s+edge|over\s*clubbed)\b/i],
  ["pure", /\b(pure(?:d)?|flush(?:ed)?|striped?|piped?|dart|pured|center\s+of\s+the\s+green|pin\s*high|clean\s+strike|middle\s+of\s+the\s+fairway|on\s+the\s+green|gimme)\b/i],
];

const YARDAGE_PATTERN = /\b(\d{2,3})\s*(?:yards?|yds?|y)\b/i;

export function parseShotNote(text: string): ParsedShotNote {
  const clean = text.trim().replace(/[-‑–]/g, " ");
  if (!clean) return {};

  const result: ParsedShotNote = {};

  for (const [club, rx] of CLUB_PATTERNS) {
    if (rx.test(clean)) {
      result.club = club;
      break;
    }
  }

  for (const [miss, rx] of MISS_PATTERNS) {
    if (rx.test(clean)) {
      result.miss = miss;
      break;
    }
  }

  const yardMatch = clean.match(YARDAGE_PATTERN);
  if (yardMatch?.[1]) {
    const val = Number.parseInt(yardMatch[1], 10);
    if (val >= 10 && val <= 400) {
      result.yardage = val;
    }
  }

  return result;
}

export function slugify(input: string): string {
  return (
    input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "round"
  );
}

export function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return "0:00";
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatToPar(toPar: number | null): string {
  if (toPar === null) return "—";
  if (toPar === 0) return "E";
  return toPar > 0 ? `+${toPar}` : String(toPar);
}
