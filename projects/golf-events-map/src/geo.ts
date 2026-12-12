export interface Point {
  lat: number;
  lng: number;
}

export const NASHVILLE: Point = { lat: 36.1627, lng: -86.7816 };

/** Great-circle distance in statute miles. */
export function miles(a: Point, b: Point): number {
  const R = 3958.8;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Estimated driving hours from straight-line distance.
 * Calibrated for regional interstate trips out of Nashville (I-65, I-40, I-24):
 * roads average ~1.15x straight-line distance at ~65 mph highway average.
 */
export const ROAD_FACTOR = 1.15;
export const ROAD_MPH = 65;

export function estHours(a: Point, b: Point): number {
  const d = miles(a, b);
  return d < 0.5 ? 0 : (d * ROAD_FACTOR) / ROAD_MPH + 0.08;
}

/** Approximate straight-line radius in meters for a given drive-time limit (for map ring). */
export function driveLimitMeters(hours: number): number {
  const straightMiles = Math.max(0, (hours - 0.08) * ROAD_MPH) / ROAD_FACTOR;
  return straightMiles * 1609.344;
}

export function formatDriveTime(hours: number): string {
  if (hours < 0.15) return "In town";
  const mins = Math.round(hours * 60);
  if (mins < 60) return `~${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m < 8) return `~${h} hr`;
  if (m > 52) return `~${h + 1} hr`;
  return `~${h}h ${Math.round(m / 5) * 5}m`;
}
