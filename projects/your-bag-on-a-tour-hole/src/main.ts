import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/700.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "./style.css";

import {
  AMATEUR_PRESETS,
  cloneBag,
  decodeHash,
  encodeHash,
  getPreset,
  importSkyTrakCsv,
  importStockYardageJson,
  TOUR_BASELINES,
  type BagProfile,
  type TourBaselineId,
} from "./bag.ts";
import { getHole, HOLES } from "./holes.ts";
import { renderHoleMap, type MapOptions, type MapShotFilter } from "./map.ts";
import { simulateHole } from "./sim.ts";

interface AppState {
  holeId: string;
  presetId: string;
  tourId: TourBaselineId;
  seed: number;
  amateurBag: BagProfile;
  importedPlayers: Array<{ id: string; name: string; bag: BagProfile }>;
  importMessage: string;
  importError: boolean;
  mapOpts: MapOptions;
}

const initialHash = decodeHash(window.location.hash);
const initialPreset = initialHash.preset ?? "dan";
const initialHole = getHole(initialHash.hole ?? HOLES[0]!.id);

const state: AppState = {
  holeId: initialHole.id,
  presetId: initialPreset,
  tourId: initialHash.tour ?? (initialHole.tour === "Korn Ferry Tour" ? "kft" : "pga"),
  seed: initialHash.seed ?? 205,
  amateurBag: getPreset(initialPreset),
  importedPlayers: [],
  importMessage:
    initialPreset === "dan"
      ? "Loaded Dan's real Ball Flight data (Stock Yardage Dec 5 + SkyTrak Dec 4 + GOLFTEC). Import a newer JSON/CSV anytime."
      : "Imports stay in your browser. Accepts Stock Yardage v1 JSON or SkyTrak session CSV.",
  importError: false,
  mapOpts: {
    filter: "tee",
    showAmateur: true,
    showPro: true,
    showBoxes: true,
  },
};

const $tourToggle = document.getElementById("tour-toggle")!;
const $holeStrip = document.getElementById("hole-strip")!;
const $stage = document.getElementById("stage")!;
const $toast = document.getElementById("toast")!;
const $btnResim = document.getElementById("btn-resim")!;
const $btnShare = document.getElementById("btn-share")!;

let toastTimer: number | undefined;
function showToast(msg: string) {
  $toast.textContent = msg;
  $toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    $toast.hidden = true;
  }, 2400);
}

function syncHash() {
  const next = encodeHash({
    hole: state.holeId,
    preset: state.presetId,
    tour: state.tourId,
    seed: state.seed,
  });
  if (window.location.hash !== next) {
    history.replaceState(null, "", next);
  }
}

function fmtDelta(v: number): string {
  const sign = v > 0 ? "+" : "";
  return `${sign}${v.toFixed(2)}`;
}

function fmtToPar(v: number): string {
  if (Math.abs(v) < 0.005) return "E";
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}`;
}

function renderHeaderControls() {
  $tourToggle.innerHTML = (["kft", "pga"] as const)
    .map(
      (id) =>
        `<button type="button" data-tour="${id}" aria-pressed="${state.tourId === id}">${id === "kft" ? "Korn Ferry Pro" : "PGA Tour Pro"}</button>`,
    )
    .join("");

  $holeStrip.innerHTML = HOLES.map(
    (h) => `
      <button type="button" class="hole-pill" data-hole="${h.id}" aria-pressed="${state.holeId === h.id}">
        <span class="hole-pill-name">${h.name}</span>
        <span class="hole-pill-meta">Par ${h.par} · ${h.yards}y · ${h.tour === "Korn Ferry Tour" ? "KFT" : "PGA"}</span>
      </button>
    `,
  ).join("");
}

function renderDistBar(label: string, d: { birdieOrBetter: number; par: number; bogey: number; doublePlus: number }): string {
  const seg = (n: number, cls: string) =>
    n > 0 ? `<div class="dist-seg ${cls}" style="width:${n}%">${n >= 10 ? `${n}%` : ""}</div>` : "";
  return `
    <div class="dist-row">
      <span class="dist-who">${label}</span>
      <div class="dist-bar">
        ${seg(d.birdieOrBetter, "dist-birdie")}
        ${seg(d.par, "dist-par")}
        ${seg(d.bogey, "dist-bogey")}
        ${seg(d.doublePlus, "dist-double")}
      </div>
    </div>
  `;
}

function renderStage() {
  const hole = getHole(state.holeId);
  const proBag = TOUR_BASELINES[state.tourId];
  const report = simulateHole(hole, state.amateurBag, proBag, state.seed, 100);
  const { amateur: am, pro, separation: sep } = report;

  // Scale separation bars relative to the largest absolute phase delta
  const maxSep = Math.max(0.25, Math.abs(sep.ott), Math.abs(sep.app), Math.abs(sep.arg), Math.abs(sep.putt));
  const sepRows: Array<{ label: string; val: number }> = [
    ...(hole.par !== 3 ? [{ label: "Off the Tee", val: sep.ott }] : []),
    { label: "Approach", val: sep.app },
    { label: "Around the Green", val: sep.arg },
    { label: "Putting", val: sep.putt },
  ];

  const filterButtons: Array<{ id: MapShotFilter; label: string }> = [
    { id: "tee", label: "Tee" },
    { id: "approach", label: "Approach" },
    { id: "all", label: "All shots" },
  ];

  $stage.innerHTML = `
    <section class="map-col" aria-label="Hole dispersion map">
      <div class="hole-head">
        <h1>${hole.name}</h1>
        <div class="hole-meta-line">
          <span>${hole.course}</span>
          <span>Par ${hole.par} · ${hole.yards} yds</span>
          <span>${hole.tour}</span>
        </div>
        <p class="hole-note">${hole.broadcastNote}</p>
      </div>

      <div class="map-toolbar">
        <div class="seg seg-sm" role="group" aria-label="Shot phase filter">
          ${filterButtons
            .map(
              (b) =>
                `<button type="button" data-filter="${b.id}" aria-pressed="${state.mapOpts.filter === b.id}">${b.label}</button>`,
            )
            .join("")}
        </div>
        <div class="layer-toggles">
          <button type="button" class="chip" data-layer="am" aria-pressed="${state.mapOpts.showAmateur}">
            <span class="dot dot-am"></span>Your Bag
          </button>
          <button type="button" class="chip" data-layer="pro" aria-pressed="${state.mapOpts.showPro}">
            <span class="dot dot-pro"></span>${state.tourId === "kft" ? "KFT Pro" : "PGA Pro"}
          </button>
          <button type="button" class="chip" data-layer="boxes" aria-pressed="${state.mapOpts.showBoxes}">
            Green Box
          </button>
        </div>
      </div>

      <div class="map-frame">
        ${renderHoleMap(hole, report, state.mapOpts)}
      </div>

      <div class="map-legend">
        <span><i class="dot dot-am"></i> Your Bag (100 plays)</span>
        <span><i class="dot dot-pro"></i> ${pro.name} (100 plays)</span>
        <span><i class="dot dot-miss"></i> Contact miss / water penalty</span>
      </div>
    </section>

    <div class="data-col">
      <section class="section" aria-label="100-play score summary">
        <div class="score-row">
          <div class="score-cell">
            <span class="score-who"><i class="dot dot-am"></i> Your Bag</span>
            <span class="score-num num-am">${am.avgScore.toFixed(2)}</span>
            <span class="score-sub">${fmtToPar(am.toPar)} to par</span>
          </div>
          <div class="score-cell">
            <span class="score-who"><i class="dot dot-pro"></i> ${state.tourId === "kft" ? "KFT Pro" : "PGA Pro"}</span>
            <span class="score-num num-pro">${pro.avgScore.toFixed(2)}</span>
            <span class="score-sub">${fmtToPar(pro.toPar)} to par</span>
          </div>
          <div class="score-cell">
            <span class="score-who">Stroke Gap</span>
            <span class="score-num num-gap">${fmtDelta(sep.total)}</span>
            <span class="score-sub">per play · seed #${state.seed}</span>
          </div>
        </div>
        <p class="takeaway">${report.takeaway}</p>
      </section>

      <section class="section" aria-label="Where the strokes separate">
        <h2>Where the strokes separate</h2>
        <div class="sep-list">
          ${sepRows
            .map((r) => {
              const pct = Math.min(100, Math.round((Math.abs(r.val) / maxSep) * 100));
              const neg = r.val < 0;
              return `
                <div class="sep-row">
                  <span class="sep-label">${r.label}</span>
                  <div class="sep-track">
                    <div class="sep-fill ${neg ? "sep-fill-neg" : ""}" style="width:${pct}%"></div>
                  </div>
                  <span class="sep-val ${neg ? "sep-val-neg" : "sep-val-pos"}">${fmtDelta(r.val)}</span>
                </div>
              `;
            })
            .join("")}
        </div>
      </section>

      <section class="section" aria-label="100-play stat breakdown">
        <h2>100-play breakdown</h2>
        <table class="stat-table">
          <thead>
            <tr>
              <th>Metric</th>
              <th>Your Bag</th>
              <th>${state.tourId === "kft" ? "KFT Pro" : "PGA Pro"}</th>
            </tr>
          </thead>
          <tbody>
            ${
              am.fairwayPct !== null && pro.fairwayPct !== null
                ? `<tr><td>Fairways hit</td><td class="col-am">${am.fairwayPct.toFixed(0)}%</td><td class="col-pro">${pro.fairwayPct.toFixed(0)}%</td></tr>`
                : ""
            }
            <tr><td>Greens in regulation</td><td class="col-am">${am.girPct.toFixed(0)}%</td><td class="col-pro">${pro.girPct.toFixed(0)}%</td></tr>
            <tr><td>Water penalty plays</td><td class="col-am">${am.penaltyPct.toFixed(0)}%</td><td class="col-pro">${pro.penaltyPct.toFixed(0)}%</td></tr>
            <tr><td>Avg tee carry</td><td class="col-am">${am.avgTeeCarry} yds</td><td class="col-pro">${pro.avgTeeCarry} yds</td></tr>
            <tr><td>Avg approach distance</td><td class="col-am">${am.avgApproachDist} yds</td><td class="col-pro">${pro.avgApproachDist} yds</td></tr>
            <tr><td>Avg putts</td><td class="col-am">${am.avgPutts.toFixed(2)}</td><td class="col-pro">${pro.avgPutts.toFixed(2)}</td></tr>
          </tbody>
        </table>

        <div class="dist-grid">
          ${renderDistBar("Your Bag", am.scoreDist)}
          ${renderDistBar(state.tourId === "kft" ? "KFT Pro" : "PGA Pro", pro.scoreDist)}
          <div class="dist-legend">
            <span><i class="swatch dist-birdie"></i>Birdie−</span>
            <span><i class="swatch dist-par"></i>Par</span>
            <span><i class="swatch dist-bogey"></i>Bogey</span>
            <span><i class="swatch dist-double"></i>Double+</span>
          </div>
        </div>
      </section>

      <section class="section" aria-label="Your bag and data import">
        <div class="bag-header">
          <h2>Your bag · ${state.amateurBag.name}</h2>
          <label class="btn import-btn">
            Import JSON / CSV
            <input type="file" class="import-input" id="file-import" accept=".json,.csv,application/json,text/csv" />
          </label>
        </div>

        <div class="bag-controls">
          <div class="seg" role="group" aria-label="Amateur bag presets">
            ${AMATEUR_PRESETS.map(
              (p) =>
                `<button type="button" data-preset="${p.id}" aria-pressed="${state.presetId === p.id}">${p.name}</button>`,
            ).join("")}
          </div>
          ${
            state.importedPlayers.length > 1
              ? `<div class="seg seg-sm" role="group" aria-label="Imported player">
                  ${state.importedPlayers
                    .map(
                      (pl) =>
                        `<button type="button" data-imported-player="${pl.id}" aria-pressed="${state.amateurBag.id === pl.bag.id}">${pl.name}</button>`,
                    )
                    .join("")}
                </div>`
              : ""
          }
        </div>

        <p class="import-status ${state.importError ? "is-error" : ""}">${state.importMessage}</p>

        <div class="bag-table-wrap">
          <table class="bag-table">
            <thead>
              <tr>
                <th>Club</th>
                <th>Carry (y)</th>
                <th>Box ± (y)</th>
                <th>Miss %</th>
              </tr>
            </thead>
            <tbody>
              ${state.amateurBag.clubs
                .map(
                  (c, idx) => `
                  <tr>
                    <td>
                      <span class="club-badge">
                        <span class="club-short">${c.short}</span>
                        <span>${c.label}</span>
                        ${c.source && c.source !== "preset" ? `<span class="club-src">${c.source === "skytrak" ? "SkyTrak" : c.source === "stock-yardage" ? "Yardage" : c.source === "golftec" ? "GOLFTEC" : "edited"}</span>` : ""}
                      </span>
                    </td>
                    <td><input class="num-input" type="number" min="30" max="350" step="1" value="${c.carry}" data-club-idx="${idx}" data-field="carry" aria-label="${c.label} carry yards" /></td>
                    <td><input class="num-input" type="number" min="2" max="60" step="1" value="${Math.round((c.depthSpread + c.lateralSpread) / 2)}" data-club-idx="${idx}" data-field="spread" aria-label="${c.label} green box spread yards" /></td>
                    <td><input class="num-input" type="number" min="0" max="45" step="1" value="${Math.round(c.mishitRate * 100)}" data-club-idx="${idx}" data-field="mishit" aria-label="${c.label} mishit percent" /></td>
                  </tr>
                `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function render() {
  syncHash();
  renderHeaderControls();
  renderStage();
}

/* ---------- Event Delegation ---------- */

$tourToggle.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-tour]");
  if (!btn) return;
  const tour = btn.dataset.tour as TourBaselineId;
  if (tour !== state.tourId) {
    state.tourId = tour;
    render();
  }
});

$holeStrip.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-hole]");
  if (!btn?.dataset.hole) return;
  state.holeId = btn.dataset.hole;
  render();
});

$btnResim.addEventListener("click", () => {
  state.seed = ((state.seed * 1664525 + 1013904223) >>> 0) % 9999 + 1;
  render();
  showToast(`Simulated 100 new plays (seed #${state.seed})`);
});

$btnShare.addEventListener("click", async () => {
  syncHash();
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast("Share link copied");
  } catch {
    showToast("URL updated in address bar");
  }
});

$stage.addEventListener("click", (e) => {
  const el = e.target as HTMLElement;

  const filterBtn = el.closest<HTMLButtonElement>("button[data-filter]");
  if (filterBtn?.dataset.filter) {
    state.mapOpts.filter = filterBtn.dataset.filter as MapShotFilter;
    renderStage();
    return;
  }

  const layerBtn = el.closest<HTMLButtonElement>("button[data-layer]");
  if (layerBtn?.dataset.layer) {
    const key = layerBtn.dataset.layer;
    if (key === "am") state.mapOpts.showAmateur = !state.mapOpts.showAmateur;
    if (key === "pro") state.mapOpts.showPro = !state.mapOpts.showPro;
    if (key === "boxes") state.mapOpts.showBoxes = !state.mapOpts.showBoxes;
    renderStage();
    return;
  }

  const presetBtn = el.closest<HTMLButtonElement>("button[data-preset]");
  if (presetBtn?.dataset.preset) {
    state.presetId = presetBtn.dataset.preset;
    state.amateurBag = getPreset(state.presetId);
    state.importedPlayers = [];
    state.importError = false;
    state.importMessage = `Loaded ${state.amateurBag.name} (${state.amateurBag.subtitle}).`;
    render();
    return;
  }

  const playerBtn = el.closest<HTMLButtonElement>("button[data-imported-player]");
  if (playerBtn?.dataset.importedPlayer) {
    const found = state.importedPlayers.find((p) => p.id === playerBtn.dataset.importedPlayer);
    if (found) {
      state.amateurBag = cloneBag(found.bag);
      render();
    }
  }
});

$stage.addEventListener("change", async (e) => {
  const target = e.target as HTMLInputElement;

  if (target.id === "file-import" && target.files?.[0]) {
    const file = target.files[0];
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith(".json") || text.trim().startsWith("{")) {
        const res = importStockYardageJson(text, state.amateurBag);
        state.importedPlayers = res.players.map((p) => ({ id: p.id, name: p.name, bag: p.bag }));
        state.amateurBag = cloneBag(res.players[0]!.bag);
        state.presetId = "custom";
        state.importError = false;
        state.importMessage = `Imported ${res.players[0]!.importedCount} clubs for ${res.players[0]!.name} from ${file.name}.`;
        showToast(`Loaded ${res.players[0]!.name}'s Stock Yardage bag`);
      } else {
        const res = importSkyTrakCsv(text, state.amateurBag);
        state.importedPlayers = [];
        state.amateurBag = res.bag;
        state.presetId = "custom";
        state.importError = false;
        state.importMessage = `Imported ${res.importedClubs} club${res.importedClubs === 1 ? "" : "s"} from ${res.totalShots} SkyTrak shots (${res.solidShots} solid) in ${file.name}.`;
        showToast(`Loaded SkyTrak CSV (${res.importedClubs} clubs)`);
      }
      render();
    } catch (err) {
      state.importError = true;
      state.importMessage = err instanceof Error ? err.message : "Could not read that file.";
      renderStage();
    }
    return;
  }

  if (target.matches("input[data-club-idx]")) {
    const idx = Number(target.dataset.clubIdx);
    const field = target.dataset.field;
    const val = Number(target.value);
    const club = state.amateurBag.clubs[idx];
    if (!club || !Number.isFinite(val)) return;

    if (field === "carry") club.carry = Math.max(30, Math.min(350, Math.round(val)));
    if (field === "spread") {
      const clamped = Math.max(2, Math.min(60, Math.round(val)));
      club.depthSpread = clamped;
      club.lateralSpread = clamped;
    }
    if (field === "mishit") club.mishitRate = Math.max(0, Math.min(0.45, val / 100));
    club.source = "edited";
    state.presetId = "custom";
    render();
  }
});

render();
