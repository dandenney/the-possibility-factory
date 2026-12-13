import type { HoleDef, Point } from "./holes.ts";

// Normalized coordinates in the 1000-unit course illustrations.
// Foreshorten the far end and widen the field of view near the tee.
export function project(hole: HoleDef, p: Point): Point {
  const t = p.y / hole.yards;
  const depth = (1.48 * t) / (1 + 0.48 * t);
  const scale = (hole.par === 3 ? 8 : 5.8) / (1 + 0.48 * t);
  return {
    x: 430 + 140 * depth + p.x * scale,
    y: 852 - 578 * depth + p.x * scale * 0.047,
  };
}
