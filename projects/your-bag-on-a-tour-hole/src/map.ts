import { type HoleDef, type Point } from "./holes.ts";
import { type ShotTrace, type SimulationReport } from "./sim.ts";

export type MapShotFilter = "tee" | "approach" | "all";

export interface MapOptions {
  filter: MapShotFilter;
  showAmateur: boolean;
  showPro: boolean;
  showBoxes: boolean;
}

const SVG_W = 420;
const SVG_H = 510;
const PAD = 28;

function makeProjector(hole: HoleDef) {
  const { xMin, xMax, yMin, yMax } = hole.bounds;
  const spanX = xMax - xMin;
  const spanY = yMax - yMin;
  const scale = Math.min((SVG_W - PAD * 2) / spanX, (SVG_H - PAD * 2) / spanY);
  const offsetX = (SVG_W - spanX * scale) / 2;
  const offsetY = (SVG_H - spanY * scale) / 2;

  return {
    scale,
    toSvg(p: Point): { x: number; y: number } {
      return {
        x: Math.round((offsetX + (p.x - xMin) * scale) * 10) / 10,
        // Flip Y so tee is at bottom and green is at top
        y: Math.round((SVG_H - offsetY - (p.y - yMin) * scale) * 10) / 10,
      };
    },
  };
}

function polyPoints(pts: Point[], toSvg: (p: Point) => { x: number; y: number }): string {
  return pts
    .map((p) => {
      const s = toSvg(p);
      return `${s.x},${s.y}`;
    })
    .join(" ");
}

function filterShots(plays: SimulationReport["amateur"]["plays"], hole: HoleDef, filter: MapShotFilter): ShotTrace[] {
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

function cloudBounds(shots: ShotTrace[]): { cx: number; cy: number; rx: number; ry: number } | null {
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

function tracerArc(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  // Subtle sideways lift so vertical shots still read as a flight arc
  const bend = Math.min(18, len * 0.08);
  const cx = mx + (dx >= 0 ? -bend * 0.35 : bend * 0.35);
  const cy = my - bend * 0.15;
  return `M ${from.x} ${from.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x} ${to.y}`;
}

export function renderHoleMap(hole: HoleDef, report: SimulationReport, opts: MapOptions): string {
  const { scale, toSvg } = makeProjector(hole);
  const teeSvg = toSvg(hole.tee);
  const pinSvg = toSvg(hole.pin);

  // Yardage guide arcs from tee
  const step = hole.yards <= 200 ? 50 : 100;
  const rings: string[] = [];
  for (let y = step; y < hole.yards; y += step) {
    const r = y * scale;
    const labelPos = toSvg({ x: hole.bounds.xMax - 6, y });
    rings.push(
      `<circle cx="${teeSvg.x}" cy="${teeSvg.y}" r="${r.toFixed(1)}" class="map-ring" />` +
        `<text x="${labelPos.x}" y="${labelPos.y - 4}" class="map-ring-label" text-anchor="end">${y}y</text>`,
    );
  }

  const waterSvg = hole.water
    .map((poly) => `<polygon points="${polyPoints(poly, toSvg)}" class="map-water" />`)
    .join("");

  const fairwaySvg = hole.fairway
    .map((poly) => `<polygon points="${polyPoints(poly, toSvg)}" class="map-fairway" />`)
    .join("");

  const bunkerSvg = hole.bunkers
    .map((poly) => `<polygon points="${polyPoints(poly, toSvg)}" class="map-bunker" />`)
    .join("");

  const greenSvg = `<polygon points="${polyPoints(hole.green.polygon, toSvg)}" class="map-green" />`;

  const dropZoneSvg = hole.dropZone
    ? (() => {
        const dz = toSvg(hole.dropZone);
        return `<rect x="${dz.x - 5}" y="${dz.y - 3}" width="10" height="6" rx="1.5" class="map-drop" />` +
          `<text x="${dz.x}" y="${dz.y + 13}" class="map-micro" text-anchor="middle">DROP</text>`;
      })()
    : "";

  const amShots = opts.showAmateur ? filterShots(report.amateur.plays, hole, opts.filter) : [];
  const proShots = opts.showPro ? filterShots(report.pro.plays, hole, opts.filter) : [];

  // Sample tracer arcs (5 per visible side) for Ball Flight feel without clutter
  const sampleStep = (list: ShotTrace[]) => {
    const stride = Math.max(1, Math.floor(list.length / 5));
    return list.filter((_, i) => i % stride === 0).slice(0, 5);
  };

  const proArcs = sampleStep(proShots)
    .map((s) => `<path d="${tracerArc(toSvg(s.from), toSvg(s.landPoint))}" class="map-arc map-arc-pro" />`)
    .join("");
  const amArcs = sampleStep(amShots)
    .map((s) => `<path d="${tracerArc(toSvg(s.from), toSvg(s.landPoint))}" class="map-arc map-arc-am" />`)
    .join("");

  // Dispersion 80% green-box ellipses
  const proBox = opts.showBoxes && opts.showPro ? cloudBounds(proShots) : null;
  const amBox = opts.showBoxes && opts.showAmateur ? cloudBounds(amShots) : null;

  const boxSvg = [
    proBox
      ? (() => {
          const c = toSvg({ x: proBox.cx, y: proBox.cy });
          return `<ellipse cx="${c.x}" cy="${c.y}" rx="${(proBox.rx * scale).toFixed(1)}" ry="${(proBox.ry * scale).toFixed(1)}" class="map-box map-box-pro" />`;
        })()
      : "",
    amBox
      ? (() => {
          const c = toSvg({ x: amBox.cx, y: amBox.cy });
          return `<ellipse cx="${c.x}" cy="${c.y}" rx="${(amBox.rx * scale).toFixed(1)}" ry="${(amBox.ry * scale).toFixed(1)}" class="map-box map-box-am" />`;
        })()
      : "",
  ].join("");

  const proDots = proShots
    .map((s) => {
      const p = toSvg(s.landPoint);
      const cls = s.penalty > 0 ? "map-dot map-dot-pro map-dot-wet" : "map-dot map-dot-pro";
      return `<circle cx="${p.x}" cy="${p.y}" r="2.7" class="${cls}" />`;
    })
    .join("");

  const amDots = amShots
    .map((s) => {
      const p = toSvg(s.landPoint);
      const cls =
        s.penalty > 0
          ? "map-dot map-dot-am map-dot-wet"
          : s.mishit
            ? "map-dot map-dot-am map-dot-mishit"
            : "map-dot map-dot-am";
      return `<circle cx="${p.x}" cy="${p.y}" r="2.9" class="${cls}" />`;
    })
    .join("");

  return `
    <svg class="hole-svg" viewBox="0 0 ${SVG_W} ${SVG_H}" role="img"
      aria-label="${hole.name} top-down dispersion map comparing ${report.amateur.name} and ${report.pro.name} over ${report.nPlays} simulated plays">
      <defs>
        <clipPath id="map-clip"><rect x="0" y="0" width="${SVG_W}" height="${SVG_H}" rx="12" /></clipPath>
      </defs>
      <g clip-path="url(#map-clip)">
        <rect x="0" y="0" width="${SVG_W}" height="${SVG_H}" class="map-rough" />
        ${rings.join("")}
        ${waterSvg}
        ${fairwaySvg}
        ${bunkerSvg}
        ${greenSvg}
        ${dropZoneSvg}
        ${proArcs}
        ${amArcs}
        ${proDots}
        ${amDots}
        ${boxSvg}
        <g class="map-tee">
          <rect x="${teeSvg.x - 10}" y="${teeSvg.y - 3}" width="20" height="6" rx="2" />
          <text x="${teeSvg.x}" y="${teeSvg.y + 15}" class="map-micro" text-anchor="middle">TEE</text>
        </g>
        <g class="map-pin">
          <line x1="${pinSvg.x}" y1="${pinSvg.y}" x2="${pinSvg.x}" y2="${pinSvg.y - 16}" />
          <polygon points="${pinSvg.x},${pinSvg.y - 16} ${pinSvg.x + 10},${pinSvg.y - 12} ${pinSvg.x},${pinSvg.y - 8}" />
          <circle cx="${pinSvg.x}" cy="${pinSvg.y}" r="2.4" />
        </g>
      </g>
    </svg>
  `;
}
