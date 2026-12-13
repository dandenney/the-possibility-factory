export interface Point {
  /** Lateral yards from tee-to-green center line (- left, + right) */
  x: number;
  /** Yards forward from tee box */
  y: number;
}

export type Surface = "green" | "fairway" | "bunker" | "water" | "rough";

export interface HoleDef {
  id: string;
  name: string;
  course: string;
  tour: "PGA Tour" | "Korn Ferry Tour";
  holeNumber: number;
  par: 3 | 4 | 5;
  yards: number;
  broadcastNote: string;
  tee: Point;
  fairway: Point[][];
  water: Point[][];
  bunkers: Point[][];
  green: {
    center: Point;
    rx: number;
    ry: number;
    polygon: Point[];
  };
  pin: Point;
  /** Safe aiming point off the tee for par 4/5 (or pin for par 3) */
  teeAim: Point;
  /** Optional intermediate layup target (e.g. par 5 or cliff hole) */
  layupTarget?: Point;
  /** Optional penalty drop zone (e.g. island par 3) */
  dropZone?: Point;
  /** Max tee carry before hitting a hard hazard (e.g. Pebble #8 cliff) */
  maxSafeTeeCarry?: number;
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number };
}

function ellipsePoly(cx: number, cy: number, rx: number, ry: number, steps = 20): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push({
      x: Math.round((cx + Math.cos(a) * rx) * 10) / 10,
      y: Math.round((cy + Math.sin(a) * ry) * 10) / 10,
    });
  }
  return pts;
}

export const HOLES: HoleDef[] = [
  {
    id: "kft-simmons-18",
    name: "Simmons Bank Open #18",
    course: "Vanderbilt Legends / The Grove (Nashville)",
    tour: "Korn Ferry Tour",
    holeNumber: 18,
    par: 4,
    yards: 470,
    broadcastNote: "A classic 470-yard Korn Ferry finishing par 4: pros hit driver then 8-iron, while an everyday bag faces a wood or hybrid over front-left water.",
    tee: { x: 0, y: 0 },
    fairway: [[
      { x: -12, y: 155 },
      { x: -16, y: 245 },
      { x: -15, y: 330 },
      { x: -10, y: 410 },
      { x: 18, y: 410 },
      { x: 22, y: 325 },
      { x: 20, y: 245 },
      { x: 14, y: 155 },
    ]],
    water: [[
      { x: -58, y: 395 },
      { x: -12, y: 405 },
      { x: -9, y: 452 },
      { x: -16, y: 488 },
      { x: -58, y: 488 },
    ]],
    bunkers: [
      ellipsePoly(24, 292, 6, 15, 14),
      ellipsePoly(20, 466, 6, 11, 14),
    ],
    green: {
      center: { x: 4, y: 470 },
      rx: 13,
      ry: 16,
      polygon: ellipsePoly(4, 470, 13, 16, 20),
    },
    pin: { x: 1, y: 472 },
    teeAim: { x: 1, y: 295 },
    bounds: { xMin: -65, xMax: 65, yMin: -20, yMax: 505 },
  },
  {
    id: "sawgrass-18",
    name: "TPC Sawgrass #18",
    course: "TPC Sawgrass (Stadium Course)",
    tour: "PGA Tour",
    holeNumber: 18,
    par: 4,
    yards: 462,
    broadcastNote: "Water hugs the entire left side from tee to green. Bailing right leaves a long approach through trees and rough into a narrow green.",
    tee: { x: 0, y: 0 },
    fairway: [[
      { x: -8, y: 170 },
      { x: -12, y: 260 },
      { x: -10, y: 350 },
      { x: -6, y: 415 },
      { x: 18, y: 415 },
      { x: 22, y: 340 },
      { x: 22, y: 255 },
      { x: 16, y: 170 },
    ]],
    water: [[
      { x: -62, y: 145 },
      { x: -15, y: 165 },
      { x: -17, y: 265 },
      { x: -14, y: 365 },
      { x: -11, y: 445 },
      { x: -14, y: 486 },
      { x: -62, y: 486 },
    ]],
    bunkers: [
      ellipsePoly(21, 456, 6, 12, 14),
      ellipsePoly(12, 484, 9, 5, 14),
    ],
    green: {
      center: { x: 3, y: 462 },
      rx: 11,
      ry: 16,
      polygon: ellipsePoly(3, 462, 11, 16, 20),
    },
    pin: { x: -1, y: 465 },
    teeAim: { x: 5, y: 285 },
    bounds: { xMin: -65, xMax: 65, yMin: -20, yMax: 500 },
  },
  {
    id: "victoria-national-18",
    name: "Victoria National #18",
    course: "Victoria National (KFT Championship)",
    tour: "Korn Ferry Tour",
    holeNumber: 18,
    par: 4,
    yards: 458,
    broadcastNote: "The Korn Ferry Tour Championship closer: a demanding fairway flanked by water left and bunkers right, into a peninsula green.",
    tee: { x: 0, y: 0 },
    fairway: [[
      { x: -10, y: 165 },
      { x: -14, y: 255 },
      { x: -12, y: 345 },
      { x: -8, y: 405 },
      { x: 16, y: 405 },
      { x: 20, y: 335 },
      { x: 18, y: 250 },
      { x: 13, y: 165 },
    ]],
    water: [
      [
        { x: -62, y: 210 },
        { x: -20, y: 235 },
        { x: -17, y: 360 },
        { x: -14, y: 432 },
        { x: -16, y: 488 },
        { x: -62, y: 488 },
      ],
      [
        { x: -16, y: 418 },
        { x: 20, y: 424 },
        { x: 24, y: 438 },
        { x: -16, y: 438 },
      ],
    ],
    bunkers: [
      ellipsePoly(22, 278, 6, 16, 14),
      ellipsePoly(20, 460, 6, 11, 14),
    ],
    green: {
      center: { x: 2, y: 458 },
      rx: 13,
      ry: 14,
      polygon: ellipsePoly(2, 458, 13, 14, 20),
    },
    pin: { x: -2, y: 460 },
    teeAim: { x: 2, y: 280 },
    bounds: { xMin: -65, xMax: 65, yMin: -20, yMax: 495 },
  },
  {
    id: "scottsdale-15",
    name: "TPC Scottsdale #15",
    course: "TPC Scottsdale (Stadium Course)",
    tour: "PGA Tour",
    holeNumber: 15,
    par: 5,
    yards: 553,
    broadcastNote: "A 553-yard risk-reward par 5 with a water-guarded island green: tour pros attack in two while everyday bags lay up and still face water on shot three.",
    tee: { x: 0, y: 0 },
    fairway: [[
      { x: -14, y: 170 },
      { x: -18, y: 280 },
      { x: -16, y: 390 },
      { x: -12, y: 470 },
      { x: 18, y: 470 },
      { x: 22, y: 385 },
      { x: 20, y: 280 },
      { x: 14, y: 170 },
    ]],
    water: [[
      { x: -58, y: 485 },
      { x: 42, y: 485 },
      { x: 42, y: 580 },
      { x: -58, y: 580 },
    ]],
    bunkers: [
      ellipsePoly(-22, 290, 6, 15, 14),
      ellipsePoly(23, 315, 6, 14, 14),
      ellipsePoly(18, 558, 7, 10, 14),
    ],
    green: {
      center: { x: 0, y: 553 },
      rx: 15,
      ry: 15,
      polygon: ellipsePoly(0, 553, 15, 15, 22),
    },
    pin: { x: -3, y: 555 },
    teeAim: { x: 2, y: 300 },
    layupTarget: { x: 3, y: 455 },
    bounds: { xMin: -65, xMax: 65, yMin: -20, yMax: 590 },
  },
  {
    id: "sawgrass-17",
    name: "TPC Sawgrass #17",
    course: "TPC Sawgrass (Island Green)",
    tour: "PGA Tour",
    holeNumber: 17,
    par: 3,
    yards: 137,
    broadcastNote: "137 yards of pure dispersion math: an island green surrounded by water where a ±10% green-box spread puts every third amateur tee ball wet.",
    tee: { x: 0, y: 0 },
    fairway: [],
    water: [[
      { x: -56, y: 78 },
      { x: 56, y: 78 },
      { x: 56, y: 182 },
      { x: -56, y: 182 },
    ]],
    bunkers: [
      ellipsePoly(-10, 123, 5, 4, 12),
    ],
    green: {
      center: { x: 0, y: 137 },
      rx: 13,
      ry: 12,
      polygon: ellipsePoly(0, 137, 13, 12, 22),
    },
    pin: { x: 4, y: 139 },
    teeAim: { x: 0, y: 137 },
    dropZone: { x: -16, y: 72 },
    bounds: { xMin: -60, xMax: 60, yMin: -12, yMax: 188 },
  },
  {
    id: "pebble-8",
    name: "Pebble Beach #8",
    course: "Pebble Beach Golf Links",
    tour: "PGA Tour",
    holeNumber: 8,
    par: 4,
    yards: 428,
    broadcastNote: "Even when the cliff forces tour pros to lay up off the tee to ~245 yards, their iron dispersion across the ocean cove still separates strokes.",
    tee: { x: 0, y: 0 },
    fairway: [[
      { x: -16, y: 140 },
      { x: -20, y: 245 },
      { x: -12, y: 266 },
      { x: 16, y: 266 },
      { x: 20, y: 230 },
      { x: 16, y: 140 },
    ]],
    water: [[
      { x: -18, y: 274 },
      { x: 64, y: 274 },
      { x: 64, y: 455 },
      { x: 12, y: 455 },
      { x: 10, y: 405 },
      { x: -18, y: 385 },
    ]],
    bunkers: [
      ellipsePoly(-15, 422, 6, 11, 14),
      ellipsePoly(15, 434, 6, 9, 14),
      ellipsePoly(0, 448, 10, 5, 14),
    ],
    green: {
      center: { x: 0, y: 428 },
      rx: 11,
      ry: 12,
      polygon: ellipsePoly(0, 428, 11, 12, 20),
    },
    pin: { x: 2, y: 428 },
    teeAim: { x: -2, y: 245 },
    maxSafeTeeCarry: 245,
    bounds: { xMin: -65, xMax: 65, yMin: -20, yMax: 468 },
  },
];

export function getHole(id: string): HoleDef {
  return HOLES.find((h) => h.id === id) ?? HOLES[0]!;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Standard ray-casting point-in-polygon check. */
export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]!.x;
    const yi = poly[i]!.y;
    const xj = poly[j]!.x;
    const yj = poly[j]!.y;
    const intersects = yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Resolve surface at a point on the hole.
 * Precedence: green > bunker > fairway > water > rough.
 * (Checking green before water lets island greens sit inside a water polygon.)
 */
export function surfaceAt(hole: HoleDef, p: Point): Surface {
  if (pointInPolygon(p, hole.green.polygon)) return "green";
  for (const b of hole.bunkers) {
    if (pointInPolygon(p, b)) return "bunker";
  }
  for (const f of hole.fairway) {
    if (pointInPolygon(p, f)) return "fairway";
  }
  for (const w of hole.water) {
    if (pointInPolygon(p, w)) return "water";
  }
  return "rough";
}

/**
 * Find a dry drop point when a shot finishes in water:
 * uses the hole's drop zone if defined, otherwise walks back along the shot line
 * until dry land is reached (falling back to the shot origin).
 */
export function resolveWaterDrop(hole: HoleDef, from: Point, wet: Point): Point {
  if (hole.dropZone) return { ...hole.dropZone };
  const steps = 24;
  for (let i = 1; i <= steps; i++) {
    const t = 1 - i / steps;
    const candidate = {
      x: from.x + (wet.x - from.x) * t,
      y: from.y + (wet.y - from.y) * t,
    };
    const surf = surfaceAt(hole, candidate);
    if (surf !== "water" && surf !== "green") {
      return candidate;
    }
  }
  return { ...from };
}
