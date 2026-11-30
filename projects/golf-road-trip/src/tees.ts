/** One tee set, with men's and women's slope merged when both exist. */
export interface Tee {
  name: string;
  yards: number;
  slopeM: number | null;
  slopeF: number | null;
  par: number | null;
}

export interface ApiTee {
  tee_name?: string | null;
  gender?: string | null;
  slope?: number | null;
  par?: number | null;
  yardage?: number | null;
}

export function normalizeTees(raw: ApiTee[]): Tee[] {
  const byKey = new Map<string, Tee>();
  for (const t of raw) {
    const yards = Number(t.yardage);
    if (!Number.isFinite(yards) || yards < 300) continue;
    const name = (t.tee_name ?? "").trim() || "Tee";
    const key = `${name}|${yards}`;
    const tee = byKey.get(key) ?? { name, yards, slopeM: null, slopeF: null, par: t.par ?? null };
    const slope = typeof t.slope === "number" && t.slope >= 55 && t.slope <= 155 ? t.slope : null;
    if ((t.gender ?? "").toLowerCase().startsWith("f")) tee.slopeF ??= slope;
    else tee.slopeM ??= slope;
    byKey.set(key, tee);
  }
  return [...byKey.values()].sort((a, b) => a.yards - b.yards);
}

/** Compact storage form: [name, yards, slopeM, slopeF, par]. */
export type PackedTee = [string, number, number | null, number | null, number | null];
export const packTee = (t: Tee): PackedTee => [t.name, t.yards, t.slopeM, t.slopeF, t.par];
export const unpackTee = ([name, yards, slopeM, slopeF, par]: PackedTee): Tee => ({ name, yards, slopeM, slopeF, par });

export function teeSlope(t: Tee): number | null {
  const s = [t.slopeM, t.slopeF].filter((v): v is number => v != null);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
}

export const TEES_ENDPOINT = (id: string) => `https://api.opengolfapi.org/api/v1/courses/${id}/tees`;
