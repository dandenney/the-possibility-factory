import type { Point } from "./geo.ts";
import { estHours } from "./geo.ts";

export interface Stop extends Point {
  id: string;
  score: number;
}

export interface TripRules {
  days: number;
  roundsPerDay: number;
  hoursPerDay: number;
}

interface DayState {
  day: number;
  used: number;
  rounds: number;
}

/**
 * Drive one leg. A golf leg lands on the same day when there's a round left and the hours fit;
 * otherwise you drive what's left of today's hours after golf and finish the leg the next
 * morning (or over several days when it's longer than a day's driving).
 */
function step(s: DayState, hours: number, golf: boolean, rules: TripRules, add: (day: number, h: number) => void): DayState {
  const { hoursPerDay: H, roundsPerDay: R } = rules;
  if ((!golf || s.rounds < R) && s.used + hours <= H + 1e-9) {
    add(s.day, hours);
    return { day: s.day, used: s.used + hours, rounds: s.rounds + (golf ? 1 : 0) };
  }
  const tonight = Math.min(Math.max(0, H - s.used), hours);
  add(s.day, tonight);
  let remaining = hours - tonight;
  let day = s.day + 1;
  while (remaining > H + 1e-9) {
    add(day, H);
    remaining -= H;
    day += 1;
  }
  add(day, remaining);
  return { day, used: remaining, rounds: golf ? 1 : 0 };
}

export interface PlanDay {
  stops: Stop[];
  drive: number;
}

export interface Layout {
  days: PlanDay[];
  totalDrive: number;
  /** True when the plan needs more days than the trip has. */
  overDays: boolean;
}

export function legsFor(start: Point, end: Point, stops: Point[]): number[] {
  const pts = [start, ...stops, end];
  return pts.slice(1).map((p, i) => estHours(pts[i]!, p));
}

/** Packs an ordered list of stops into days. `legs` (stops + 1 entries) overrides the estimates. */
export function layoutDays(start: Point, end: Point, stops: Stop[], rules: TripRules, legs = legsFor(start, end, stops)): Layout {
  const days: PlanDay[] = [];
  const add = (d: number, h: number) => {
    while (days.length <= d) days.push({ stops: [], drive: 0 });
    days[d]!.drive += h;
  };
  let s: DayState = { day: 0, used: 0, rounds: 0 };
  add(0, 0);
  legs.forEach((h, i) => {
    const golf = i < stops.length;
    s = step(s, h, golf, rules, add);
    if (golf) days[s.day]!.stops.push(stops[i]!);
  });
  const totalDrive = legs.reduce((a, b) => a + b, 0);
  return { days, totalDrive, overDays: days.length > rules.days };
}

/** Orders stops into a sensible path from start to end: cheapest insertion, then 2-opt. */
export function orderStops<T extends Point>(start: Point, end: Point, stops: T[]): T[] {
  const path: T[] = [];
  const at = (i: number): Point => (i < 0 ? start : i >= path.length ? end : path[i]!);
  for (const s of stops) {
    let best = 0;
    let bestCost = Infinity;
    for (let i = 0; i <= path.length; i++) {
      const cost = estHours(at(i - 1), s) + estHours(s, at(i)) - estHours(at(i - 1), at(i));
      if (cost < bestCost) [best, bestCost] = [i, cost];
    }
    path.splice(best, 0, s);
  }
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < path.length - 1; i++) {
      for (let j = i + 1; j < path.length; j++) {
        const before = estHours(at(i - 1), path[i]!) + estHours(path[j]!, at(j + 1));
        const after = estHours(at(i - 1), path[j]!) + estHours(path[i]!, at(j + 1));
        if (after + 1e-9 < before) {
          path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse());
          improved = true;
        }
      }
    }
  }
  return path;
}

/** Score points traded for one hour of driving when choosing between plans. */
export const POINTS_PER_HOUR = 2;

export function planValue(stops: Stop[], layout: Layout): number {
  return stops.reduce((a, s) => a + s.score, 0) - POINTS_PER_HOUR * layout.totalDrive;
}

interface Beam {
  path: Stop[];
  state: DayState;
  drive: number;
  value: number;
  ids: Set<string>;
}

/**
 * Picks the courses with the best total beginner score that fit the trip: rounds per day,
 * driving hours per day and the number of days, trading 2 points per hour of driving.
 */
export function autoPlan(start: Point, end: Point, pool: Stop[], rules: TripRules, width = 60): Stop[] {
  const slots = rules.days * rules.roundsPerDay;
  const noop = () => {};
  const finishes = (b: Beam) => step(b.state, estHours(b.path.at(-1) ?? start, end), false, rules, noop).day < rules.days;
  let beams: Beam[] = [{ path: [], state: { day: 0, used: 0, rounds: 0 }, drive: 0, value: 0, ids: new Set() }];
  let best: Beam | null = null;
  const finalValue = (b: Beam) => b.value - POINTS_PER_HOUR * estHours(b.path.at(-1) ?? start, end);
  for (let depth = 0; depth < slots; depth++) {
    const next = new Map<string, Beam>();
    for (const b of beams) {
      const from = b.path.at(-1) ?? start;
      for (const c of pool) {
        if (b.ids.has(c.id)) continue;
        const leg = estHours(from, c);
        const state = step(b.state, leg, true, rules, noop);
        if (state.day >= rules.days) continue;
        const nb: Beam = {
          path: [...b.path, c],
          state,
          drive: b.drive + leg,
          value: b.value + c.score - POINTS_PER_HOUR * leg,
          ids: new Set(b.ids).add(c.id),
        };
        if (!finishes(nb)) continue;
        const key = [...nb.ids].sort().join(",") + "@" + c.id;
        const seen = next.get(key);
        if (!seen || seen.value < nb.value) next.set(key, nb);
      }
    }
    beams = [...next.values()].sort((a, b) => finalValue(b) - finalValue(a)).slice(0, width);
    if (!beams.length) break;
    if (!best || finalValue(beams[0]!) > finalValue(best)) best = beams[0]!;
  }
  return best?.path ?? [];
}

export interface WhyNot {
  stop: Stop;
  /** Null when it can't replace any pick without breaking the days or driving hours. */
  swap: { replaces: Stop; day: number; valueDelta: number; driveDelta: number } | null;
}

/** For courses the planner skipped, the best single swap into the plan and what it would cost. */
export function whyNot(start: Point, end: Point, plan: Stop[], rules: TripRules, skipped: Stop[]): WhyNot[] {
  const base = layoutDays(start, end, plan, rules);
  const baseValue = planValue(plan, base);
  return skipped.map((stop) => {
    let swap: WhyNot["swap"] = null;
    plan.forEach((replaces, i) => {
      const trial = plan.map((p, j) => (j === i ? stop : p));
      const layout = layoutDays(start, end, trial, rules);
      if (layout.overDays) return;
      const valueDelta = planValue(trial, layout) - baseValue;
      if (!swap || valueDelta > swap.valueDelta) {
        const day = layout.days.findIndex((d) => d.stops.includes(stop));
        swap = { replaces, day, valueDelta, driveDelta: layout.totalDrive - base.totalDrive };
      }
    });
    return { stop, swap };
  });
}
