import { escapeText } from "./escape.ts";
import { icon } from "./icons.ts";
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
  tourId:
    initialHash.tour ??
    (initialHole.tour === "Korn Ferry Tour" ? "kft" : "pga"),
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
    showYardage: false,
  },
};

const $tourToggle = document.getElementById("tour-toggle")!;
const $holeStrip = document.getElementById("hole-strip")!;
const $stage = document.getElementById("stage")!;
const $toast = document.getElementById("toast")!;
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
        <img alt="" src="/${h.id}.webp" loading="lazy"/><span class="hole-pill-name">${h.name}</span>
        <span class="hole-pill-meta">Par ${h.par} · ${h.yards}y · ${h.tour === "Korn Ferry Tour" ? "KFT" : "PGA"}</span>
      </button>
    `,
  ).join("");
}

function renderDistBar(
  label: string,
  d: { birdieOrBetter: number; par: number; bogey: number; doublePlus: number },
): string {
  const seg = (n: number, cls: string) =>
    n > 0
      ? `<div class="dist-seg ${cls}" title="${n}%" style="width:${n}%">${n >= 10 ? `${n}%` : ""}</div>`
      : "";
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
  const maxSep = Math.max(
    0.25,
    Math.abs(sep.ott),
    Math.abs(sep.app),
    Math.abs(sep.arg),
    Math.abs(sep.putt),
  );
  const sepRows: Array<{ label: string; val: number }> = [
    ...(hole.par !== 3 ? [{ label: "Off the Tee", val: sep.ott }] : []),
    { label: "Approach", val: sep.app },
    { label: "Around the Green", val: sep.arg },
    { label: "Putting", val: sep.putt },
  ];

  const filterButtons: Array<{ id: MapShotFilter; label: string }> = [
    { id: "tee", label: "Tee shots" },
    ...(hole.par === 3 ? [] : [{ id: "approach" as const, label: "Approach" }]),
    { id: "all", label: "All shots" },
  ];

  const proLabel = state.tourId === "kft" ? "Korn Ferry Pro" : "PGA Tour Pro";
  const score = (
    side: string,
    label: string,
    value: number,
    par: number,
    id: string,
  ) => `
   <button class="score ${side}" data-open="${id}" aria-label="${label}, ${value.toFixed(2)} strokes, change ${id}">
   <span><i class="dot"></i>${label} ${icon("down")}</span>
   <strong>${value.toFixed(2)}</strong><small>${fmtToPar(par)} to par</small></button>`;
  const openDialog = $stage.querySelector<HTMLDialogElement>("dialog[open]");
  const scroll = openDialog?.scrollTop;
  const focus = document.activeElement;
  $stage.innerHTML = `
  <div class="scene">
    ${renderHoleMap(hole, report, state.mapOpts)}
    <div class="tools">
    <div class="seg" aria-label="Shot phase" role="group">
      ${filterButtons.map((b) => `<button data-filter="${b.id}" aria-pressed="${b.id === state.mapOpts.filter}">${b.label}</button>`).join("")}
    </div>
    <button class="layers" aria-label="Map layers" data-open="layers">${icon("layers")}</button>
    </div>
  </div>
  <section class="intro">
    <div class="kicker">${hole.tour}</div>
    <h1>${hole.name.split(" #")[0]}</h1>
    <div class="location">${icon("pin")} ${hole.course}</div>
    <div class="meta">Hole ${hole.holeNumber}<b></b>Par ${hole.par}<b></b>${hole.yards} yards</div>
  </section>
  <section class="results" aria-label="100-play score summary">
    <div class="caption">Average score <span>100 plays</span></div>
    <div class="scores">
    ${score("am", "Your bag", am.avgScore, am.toPar, "bag")}
    ${score("pro", proLabel, pro.avgScore, pro.toPar, "tour")}
    </div>
    <div class="gap">Stroke gap <strong>${fmtDelta(sep.total)}</strong></div>
    <button class="primary" id="btn-resim">${icon("replay")} Simulate 100 plays</button>
    <button class="breakdown" data-open="report">${icon("chart")} View breakdown ${icon("arrow")}</button>
  </section>
  <dialog id="layers" aria-label="Map layers">
    <div class="dialog-top"><h2>Map layers</h2><button data-close aria-label="Close">${icon("close")}</button></div>
    <div class="choices">
     <button data-layer="am" aria-pressed="${state.mapOpts.showAmateur}"><i class="dot am"></i>Your bag</button>
     <button data-layer="pro" aria-pressed="${state.mapOpts.showPro}"><i class="dot pro"></i>${proLabel}</button>
     <button data-layer="yardage" aria-pressed="${state.mapOpts.showYardage}">Yardage from tee</button>
     <button data-layer="boxes" aria-pressed="${state.mapOpts.showBoxes}">Dispersion ellipses</button>
    </div>
    <p><i class="dot miss"></i> Contact miss or water penalty</p>
    <p>Tap or hover over a dot to inspect the shot. Lines trace five sample shots per player. Tee labels show average carry on par 4s and 5s. Course illustrations are approximate.</p>
  </dialog>
  <dialog id="report" aria-label="Score breakdown">
    <div class="dialog-top"><h2>Hole ${hole.holeNumber} breakdown</h2><button data-close aria-label="Close">${icon("close")}</button></div>
    <p>${hole.broadcastNote}</p>
    <div class="caption">Stroke gap ${fmtDelta(sep.total)} <span>Seed #${state.seed}</span></div>
    <p class="takeaway">${report.takeaway.replace(" — ", ", ")}</p>
      <section class="section" aria-label="Where the strokes separate">
        <h2>Where the strokes separate</h2>
        <div class="sep-list">
          ${sepRows
            .map((r) => {
              const pct = Math.min(
                100,
                Math.round((Math.abs(r.val) / maxSep) * 100),
              );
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

    </dialog>
    <dialog id="bag" aria-label="My bag">
      <div class="dialog-top"><h2>My bag</h2><button data-close aria-label="Close">${icon("close")}</button></div>
      <section class="section" aria-label="Your bag and data import">
        <div class="bag-header">
          <h2>${escapeText(state.amateurBag.name)}</h2>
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
                        `<button type="button" data-imported-player="${escapeText(pl.id)}" aria-pressed="${state.amateurBag.id === pl.bag.id}">${escapeText(pl.name)}</button>`,
                    )
                    .join("")}
                </div>`
              : ""
          }
        </div>

        <p class="import-status ${state.importError ? "is-error" : ""}">${escapeText(state.importMessage)}</p>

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
                        <span class="club-short">${escapeText(c.short)}</span>
                        <span>${escapeText(c.label)}</span>
                        ${c.source && c.source !== "preset" ? `<span class="club-src">${c.source === "skytrak" ? "SkyTrak" : c.source === "stock-yardage" ? "Yardage" : c.source === "golftec" ? "GOLFTEC" : "edited"}</span>` : ""}
                      </span>
                    </td>
                    <td><input class="num-input" type="number" min="30" max="350" step="1" value="${c.carry}" data-club-idx="${idx}" data-field="carry" aria-label="${escapeText(c.label)} carry yards" /></td>
                    <td><input class="num-input" type="number" min="2" max="60" step="1" value="${Math.round((c.depthSpread + c.lateralSpread) / 2)}" data-club-idx="${idx}" data-field="spread" aria-label="${escapeText(c.label)} green box spread yards" /></td>
                    <td><input class="num-input" type="number" min="0" max="45" step="1" value="${Math.round(c.mishitRate * 100)}" data-club-idx="${idx}" data-field="mishit" aria-label="${escapeText(c.label)} mishit percent" /></td>
                  </tr>
                `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </dialog>
  `;
  if (openDialog) {
    const dialog = document.getElementById(openDialog.id) as HTMLDialogElement;
    dialog.showModal();
    dialog.scrollTop = scroll ?? 0;
  }
  if (focus instanceof HTMLElement) {
    const attr = [
      "data-layer",
      "data-filter",
      "data-preset",
      "data-imported-player",
      "data-field",
    ].find((key) => focus.hasAttribute(key));
    const selector = focus.id
      ? "#" + focus.id
      : attr
        ? `[${attr}="${CSS.escape(focus.getAttribute(attr)!)}"]${focus.dataset.clubIdx ? `[data-club-idx="${focus.dataset.clubIdx}"]` : ""}`
        : "";
    if (selector)
      $stage
        .querySelector<HTMLElement>(selector)
        ?.focus({ preventScroll: true });
  }
}

function render() {
  syncHash();
  renderHeaderControls();
  renderStage();
}

/* ---------- Event Delegation ---------- */

$tourToggle.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-tour]",
  );
  if (!btn) return;
  const tour = btn.dataset.tour as TourBaselineId;
  $tourToggle.closest("dialog")?.close();
  if (tour !== state.tourId) {
    state.tourId = tour;
    render();
  }
});

$holeStrip.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-hole]",
  );
  if (!btn?.dataset.hole) return;
  selectHole(btn.dataset.hole);
});

document
  .querySelectorAll<HTMLElement>("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon!)));
function selectHole(id: string) {
  state.holeId = id;
  if (getHole(id).par === 3 && state.mapOpts.filter === "approach")
    state.mapOpts.filter = "tee";
  document.querySelector<HTMLDialogElement>("#holes")!.close();
  render();
}
document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const btn = target.closest("button");
  if (target instanceof HTMLDialogElement) {
    const r = target.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      target.close();
  }
  if (!btn) return;
  if (btn.dataset.open)
    document
      .querySelector<HTMLDialogElement>("#" + btn.dataset.open)!
      .showModal();
  if (btn.hasAttribute("data-close")) btn.closest("dialog")?.close();
  if (btn.dataset.step) {
    const i = HOLES.findIndex((h) => h.id === state.holeId);
    selectHole(
      HOLES[(i + Number(btn.dataset.step) + HOLES.length) % HOLES.length]!.id,
    );
  }
  if (btn.id === "btn-resim") {
    state.seed = (((state.seed * 1664525 + 1013904223) >>> 0) % 9999) + 1;
    render();
    showToast("100 new plays simulated");
  }
});
$btnShare.addEventListener("click", async () => {
  syncHash();
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast(
      state.presetId === "custom"
        ? "Hole link copied. Custom bag data stays private."
        : "Share link copied",
    );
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
    if (key === "yardage")
      state.mapOpts.showYardage = !state.mapOpts.showYardage;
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

  const playerBtn = el.closest<HTMLButtonElement>(
    "button[data-imported-player]",
  );
  if (playerBtn?.dataset.importedPlayer) {
    const found = state.importedPlayers.find(
      (p) => p.id === playerBtn.dataset.importedPlayer,
    );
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
      if (
        file.name.toLowerCase().endsWith(".json") ||
        text.trim().startsWith("{")
      ) {
        const res = importStockYardageJson(text, state.amateurBag);
        state.importedPlayers = res.players.map((p) => ({
          id: p.id,
          name: p.name,
          bag: p.bag,
        }));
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
      state.importMessage =
        err instanceof Error ? err.message : "Could not read that file.";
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

    if (field === "carry")
      club.carry = Math.max(30, Math.min(350, Math.round(val)));
    if (field === "spread") {
      const clamped = Math.max(2, Math.min(60, Math.round(val)));
      club.depthSpread = clamped;
      club.lateralSpread = clamped;
    }
    if (field === "mishit")
      club.mishitRate = Math.max(0, Math.min(0.45, val / 100));
    club.source = "edited";
    state.presetId = "custom";
    target.value = String(
      field === "carry"
        ? club.carry
        : field === "spread"
          ? club.depthSpread
          : Math.round(club.mishitRate * 100),
    );
    // Keep the editor mounted while tabbing through the clubs.
    const dialog = target.closest("dialog")!;
    dialog.onclose = () => {
      if (dialog.isConnected) render();
    };
  }
});

function inspectShot(event: PointerEvent) {
  const tip = $stage.querySelector<HTMLOutputElement>(".shot-detail")!;
  const target = event.target as Element;
  const shot = target.closest<SVGCircleElement>("[data-shot]");
  if (!shot) {
    tip.hidden = true;
    return;
  }
  const rect = shot.getBoundingClientRect();
  const view = tip.parentElement!.getBoundingClientRect();
  tip.textContent = shot.dataset.shot!;
  tip.hidden = false;
  const pad = tip.offsetWidth / 2 + 8;
  tip.style.left =
    Math.min(
      view.width - pad,
      Math.max(pad, rect.left + rect.width / 2 - view.left),
    ) + "px";
  tip.style.top = rect.top - view.top - 10 + "px";
}
$stage.addEventListener("pointerdown", inspectShot);
$stage.addEventListener("pointerover", (event) => {
  if (event.pointerType === "mouse") inspectShot(event);
});
$stage.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse")
    $stage.querySelector<HTMLOutputElement>(".shot-detail")!.hidden = true;
});
render();
