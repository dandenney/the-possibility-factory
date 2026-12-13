import { escapeText } from "./escape.ts";
import { project } from "./projection.ts";
import { distance, type HoleDef, type Point } from "./holes.ts";
import { type ShotTrace, type SimulationReport } from "./sim.ts";

export type MapShotFilter = "tee" | "approach" | "all";

export interface MapOptions {
  filter: MapShotFilter;
  showAmateur: boolean;
  showPro: boolean;
  showBoxes: boolean;
  showYardage: boolean;
}

function filterShots(
  plays: SimulationReport["amateur"]["plays"],
  hole: HoleDef,
  filter: MapShotFilter,
): ShotTrace[] {
  const out: ShotTrace[] = [];
  for (const play of plays) {
    for (const s of play.shots) {
      if (filter === "tee") {
        if (s.stroke === 1) out.push(s);
      } else if (filter === "approach") {
        if (hole.par === 3 ? s.stroke === 1 : s.category === "app") out.push(s);
      } else {
        out.push(s);
      }
    }
  }
  return out;
}

function cloudBounds(
  shots: ShotTrace[],
): { cx: number; cy: number; rx: number; ry: number } | null {
  const dry = shots.filter((s) => !s.mishit);
  const pool = dry.length >= 6 ? dry : shots;
  if (pool.length < 3) return null;

  const xs = pool.map((s) => s.landPoint.x);
  const ys = pool.map((s) => s.landPoint.y);
  const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
  const vx = xs.reduce((a, x) => a + (x - cx) ** 2, 0) / xs.length;
  const vy = ys.reduce((a, y) => a + (y - cy) ** 2, 0) / ys.length;

  // ±1.28 sigma covers ~80% of shots (matching green-box spread)
  return {
    cx,
    cy,
    rx: Math.max(4, Math.sqrt(vx) * 1.28),
    ry: Math.max(4, Math.sqrt(vy) * 1.28),
  };
}

// Project a sample of real landings with an illustrative lift above the ground.
function shotLayer(
  hole: HoleDef,
  shots: ShotTrace[],
  side: string,
  boxes: boolean,
) {
  const at = (p: Point) => project(hole, p);
  const cloud = boxes ? cloudBounds(shots) : null;
  let spread = "";
  if (cloud) {
    const points = Array.from({ length: 64 }, (_, i) => {
      const a = (i * Math.PI) / 32;
      const p = at({
        x: cloud.cx + cloud.rx * Math.cos(a),
        y: cloud.cy + cloud.ry * Math.sin(a),
      });
      return p.x + "," + p.y;
    });
    spread = `<polygon points="${points.join(" ")}" class="spread"/>`;
  }
  const stride = Math.max(1, Math.floor(shots.length / 5));
  const lines = shots
    .filter((_, i) => i % stride === 0)
    .slice(0, 5)
    .map((s, i) => {
      const a = at(s.from),
        b = at(s.landPoint);
      const lift = Math.min(215, Math.hypot(b.x - a.x, b.y - a.y) * 0.57);
      const bend = (side === "am" ? -1 : 1) * lift * 0.38;
      return `<path class="flight" style="--delay:${i * 0.08}s" pathLength="1" d="M${a.x} ${a.y}Q${(a.x + b.x) / 2 + bend} ${(a.y + b.y) / 2 - lift} ${b.x} ${b.y}"/>`;
    })
    .join("");
  const dots = shots
    .map((s, i) => {
      const p = at(s.landPoint);
      const miss = s.penalty > 0 || s.mishit;
      return `<circle class="landing ${miss ? "miss" : ""}" style="--delay:${0.45 + (i % 21) * 0.022}s" cx="${p.x}" cy="${p.y}" r="${miss ? 4 : 4.6}" data-shot="${side === "am" ? "Your bag" : "Pro"} · Play ${s.playIndex + 1} · ${escapeText(s.clubShort)} · ${Math.round(distance(s.from, s.carryPoint))} yd carry · ${s.surfaceAfter}${s.penalty ? " · penalty" : s.mishit ? " · contact miss" : ""}"/>`;
    })
    .join("");
  return `<g class="${side}">${spread}${lines}${dots}</g>`;
}

export function renderHoleMap(
  hole: HoleDef,
  report: SimulationReport,
  opts: MapOptions,
) {
  const pin = project(hole, hole.pin),
    tee = project(hole, hole.tee);
  const drop = hole.dropZone && project(hole, hole.dropZone);
  const teeView = opts.filter === "tee" && hole.par !== 3;
  const label = (side: string, yards: number) => {
    const y = project(hole, { x: 0, y: yards }).y;
    return `<span class="carry ${side}" style="top:${y / 10}%"><i class="dot"></i>${yards} yds</span>`;
  };
  const guides: string[] = [];
  if (opts.showYardage) {
    const step = hole.yards <= 200 ? 50 : 100;
    for (let y = step; y < hole.yards; y += step) {
      const points = Array.from({ length: 41 }, (_, i) => {
        const angle = ((i - 20) * Math.min(0.72, 52 / y)) / 20;
        const p = project(hole, {
          x: y * Math.sin(angle),
          y: y * Math.cos(angle),
        });
        return p;
      });
      const end = points[40]!;
      guides.push(
        `<polyline points="${points.map((p) => p.x + "," + p.y).join(" ")}" fill="none" stroke="white" stroke-width="1.6" stroke-dasharray="5 6"/><text class="drop" x="${end.x}" y="${end.y - 6}" text-anchor="end">${y}y</text>`,
      );
    }
  }
  return `<img class="landscape" alt="" src="/${hole.id}.webp" fetchpriority="high"/>
 <svg class="course" viewBox="0 0 1000 1000" preserveAspectRatio="none" role="img" aria-label="${hole.name}, ${report.nPlays} simulated plays per bag">
 ${guides.join("")}
 ${drop ? `<text x="${drop.x}" y="${drop.y}" class="drop">DROP</text>` : ""}
 ${opts.showPro ? shotLayer(hole, filterShots(report.pro.plays, hole, opts.filter), "pro", opts.showBoxes) : ""}
 ${opts.showAmateur ? shotLayer(hole, filterShots(report.amateur.plays, hole, opts.filter), "am", opts.showBoxes) : ""}
 <g transform="translate(${pin.x} ${pin.y})" class="flag">
 <ellipse rx="9" ry="4" fill="#153625"/><path stroke="white" stroke-width="3" d="M0 0V-74"/>
 <path fill="#fb4d32" d="M1-73Q16-81 31-70T58-67Q46-48 29-53T1-48Z"/></g>
 <g transform="translate(${tee.x} ${tee.y})"><ellipse cy="7" rx="17" ry="6" fill="#10312988"/><circle r="14" stroke="white" fill="none" stroke-width="2"/><circle r="8" fill="white"/></g>
 </svg>
 ${teeView && opts.showAmateur ? label("am", report.amateur.avgTeeCarry) : ""}
 ${teeView && opts.showPro ? label("pro", report.pro.avgTeeCarry) : ""}
 <output class="shot-detail" hidden></output>`;
}
