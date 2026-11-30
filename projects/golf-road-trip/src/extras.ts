/** Things beyond yardage that might make a course worth the drive. Null means unknown. */
export interface Extras {
  /** Mapped water features (ponds, creeks, water hazards). Null when nobody has mapped the course. */
  water: number | null;
  bunkers: number | null;
  /** OpenGolfAPI star rating out of 5, when it has one. */
  rating: number | null;
  reviews: number | null;
  /** Bitmask of best months, bit 0 = January. */
  bestMonths: number | null;
}

export type PackedExtras = [number | null, number | null, number | null, number | null, number | null];

export const WATER_TYPES = new Set(["water_hazard", "lateral_water_hazard", "creek", "pond", "lake", "stream", "river", "water"]);

export const packExtras = (e: Extras): PackedExtras => [e.water, e.bunkers, e.rating, e.reviews, e.bestMonths];
export const unpackExtras = ([water, bunkers, rating, reviews, bestMonths]: PackedExtras): Extras => ({ water, bunkers, rating, reviews, bestMonths });

export const monthMask = (months: number[]) => months.reduce((m, n) => (n >= 1 && n <= 12 ? m | (1 << (n - 1)) : m), 0);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Year-round", "Apr–Oct", or "Nov–Feb" for runs that wrap the new year; gaps become comma-separated runs. */
export function monthsText(mask: number): string | null {
  if (!mask) return null;
  if (mask === 0xfff) return "Year-round";
  const on = (m: number) => Boolean(mask & (1 << (((m % 12) + 12) % 12)));
  let first = 0;
  while (on(first - 1) && first > -11) first--;
  const runs: [number, number][] = [];
  for (let m = first; m < first + 12; m++) {
    if (!on(m)) continue;
    const last = runs.at(-1);
    if (last && last[1] === m - 1) last[1] = m;
    else runs.push([m, m]);
  }
  const name = (m: number) => MONTHS[((m % 12) + 12) % 12];
  return runs.map(([a, b]) => (a === b ? name(a) : `${name(a)}–${name(b)}`)).join(", ");
}

/** One line for a course row, e.g. "★ 3.9 (295 reviews) · 4 water features mapped · 20 bunkers · Best Apr–Oct". */
export function extrasText(e: Extras): string | null {
  const parts: string[] = [];
  if (e.rating != null) parts.push(`★ ${e.rating.toFixed(1)}${e.reviews ? ` (${e.reviews.toLocaleString("en-US")} review${e.reviews === 1 ? "" : "s"})` : ""}`);
  if (e.water != null) parts.push(e.water ? `${e.water} water feature${e.water === 1 ? "" : "s"} mapped` : "No water mapped");
  if (e.bunkers) parts.push(`${e.bunkers} bunker${e.bunkers === 1 ? "" : "s"}`);
  const months = e.bestMonths == null ? null : monthsText(e.bestMonths);
  if (months) parts.push(months === "Year-round" ? "Good year-round" : `Best ${months}`);
  return parts.length ? parts.join(" · ") : null;
}
