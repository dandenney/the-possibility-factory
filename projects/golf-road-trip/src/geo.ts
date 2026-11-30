export interface Point {
  lat: number;
  lng: number;
}

export function miles(a: Point, b: Point): number {
  const R = 3958.8;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Estimated driving hours from straight-line distance. Calibrated against OSRM on 11 Southeast
 * trips (17 to 637 miles): roads run about 1.15x the straight line at about 52 mph, landing
 * within about 10% of OSRM on trips over 100 miles. The plan's real legs come from OSRM.
 */
export const ROAD_FACTOR = 1.15;
export const ROAD_MPH = 52;
export function estHours(a: Point, b: Point): number {
  const d = miles(a, b);
  return d < 0.5 ? 0 : (d * ROAD_FACTOR) / ROAD_MPH + 0.1;
}

export interface Reach {
  fromStart: number;
  toEnd: number;
  /** Extra driving versus going straight from start to end. */
  detour: number;
}

export function reach(start: Point, end: Point, p: Point): Reach {
  const fromStart = estHours(start, p);
  const toEnd = estHours(p, end);
  return { fromStart, toEnd, detour: fromStart + toEnd - estHours(start, end) };
}

/**
 * A course is reachable when you can drive start → course → end within the whole trip's
 * driving budget (days × hours per day). A→B trips get an oval around the route;
 * a trip that ends at home gets a circle.
 */
export function isReachable(r: Reach, days: number, hoursPerDay: number): boolean {
  return r.fromStart + r.toEnd <= days * hoursPerDay;
}
