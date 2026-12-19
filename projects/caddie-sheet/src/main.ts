import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/700.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "./style.css";

import { defaultBags, driverCarryOf, loadBags, parseStockYardageJson, saveBags, sortClubs } from "./bag.ts";
import {
  checkLiveStatus,
  enrichHoles,
  formatMicros,
  loadCourseSheet,
  loadCourseTees,
  searchCourses,
} from "./golfkit-client.ts";
import { buildSampleCourse, SAMPLE_TEES } from "./sample.ts";
import { planHole, summarizeRound } from "./strategy.ts";
import type { CourseBundle, CourseSearchResult, Gender, PlayerBag, TeeOption, TeeRecommendation } from "./types.ts";

type FilterMode = "all" | "front" | "back" | "danger";

interface AppState {
  bags: PlayerBag[];
  activeBagId: string;
  liveConfigured: boolean | null;
  sessionCostMicros: number;
  searchResults: CourseSearchResult[];
  availableTees: TeeOption[];
  recommendedTee?: TeeRecommendation;
  course: CourseBundle;
  filter: FilterMode;
  busy: boolean;
}

const initialBags = loadBags(typeof localStorage !== "undefined" ? localStorage : undefined);
const initialBag = initialBags[0]!;

const state: AppState = {
  bags: initialBags,
  activeBagId: initialBag.id,
  liveConfigured: null,
  sessionCostMicros: 0,
  searchResults: [],
  availableTees: SAMPLE_TEES,
  course: buildSampleCourse(initialBag.gender === "F" ? "Forward" : "White", initialBag.handicapIndex),
  filter: "all",
  busy: false,
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const elPlayerSwitch = $<HTMLDivElement>("player-switch");
const elLiveStatus = $<HTMLSpanElement>("live-status");
const elCostMeter = $<HTMLSpanElement>("cost-meter");
const elError = $<HTMLDivElement>("error-banner");
const elSearchForm = $<HTMLFormElement>("search-form");
const elQuery = $<HTMLInputElement>("course-query");
const elSearchBtn = $<HTMLButtonElement>("search-btn");
const elLoadSample = $<HTMLButtonElement>("load-sample");
const elSearchResults = $<HTMLUListElement>("search-results");
const elCourseHeader = $<HTMLElement>("course-header");
const elTeeStrip = $<HTMLElement>("tee-strip");
const elSummaryGrid = $<HTMLElement>("summary-grid");
const elNineFilter = $<HTMLDivElement>("nine-filter");
const elEnrichActions = $<HTMLDivElement>("enrich-actions");
const elHolesGrid = $<HTMLElement>("holes-grid");
const elTermsNote = $<HTMLParagraphElement>("terms-note");
const elBagDialog = $<HTMLDialogElement>("bag-dialog");
const elProfileFields = $<HTMLDivElement>("profile-fields");
const elClubEditor = $<HTMLDivElement>("club-editor");
const elImportStatus = $<HTMLParagraphElement>("import-status");
const elToast = $<HTMLDivElement>("toast");

function activeBag(): PlayerBag {
  return state.bags.find((b) => b.id === state.activeBagId) ?? state.bags[0]!;
}

function esc(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] ?? ch);
}

let toastTimer: number | undefined;
function toast(msg: string): void {
  elToast.textContent = msg;
  elToast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    elToast.hidden = true;
  }, 2600);
}

function showError(msg: string | null): void {
  if (!msg) {
    elError.hidden = true;
    elError.textContent = "";
  } else {
    elError.hidden = false;
    elError.textContent = msg;
  }
}

function addCost(micros: number): void {
  state.sessionCostMicros += micros;
  elCostMeter.textContent = `Session: ${formatMicros(state.sessionCostMicros)}`;
}

function renderPlayerSwitch(): void {
  elPlayerSwitch.innerHTML = state.bags
    .map(
      (b) =>
        `<button type="button" data-bag="${esc(b.id)}" aria-pressed="${b.id === state.activeBagId}">${esc(b.name)}</button>`,
    )
    .join("");
}

function renderLiveStatus(): void {
  if (state.liveConfigured === null) {
    elLiveStatus.className = "status-pill";
    elLiveStatus.textContent = "Checking GolfKit…";
  } else if (state.liveConfigured) {
    elLiveStatus.className = "status-pill live";
    elLiveStatus.textContent = "GolfKit live · real-time only";
  } else {
    elLiveStatus.className = "status-pill demo";
    elLiveStatus.textContent = "Demo mode · add GOLFKIT_API_KEY for live courses";
  }
}

function renderSearchResults(): void {
  if (state.searchResults.length === 0) {
    elSearchResults.hidden = true;
    elSearchResults.innerHTML = "";
    return;
  }
  elSearchResults.hidden = false;
  elSearchResults.innerHTML = state.searchResults
    .map((c) => {
      const loc = [c.city, c.state, c.country].filter(Boolean).join(", ");
      const tags = [
        c.access ? `<span class="sr-tag">${esc(c.access)}</span>` : "",
        c.holes ? `<span class="sr-tag">${c.holes}h</span>` : "",
        c.hasGeometry ? `<span class="sr-tag">mapped</span>` : "",
      ].join("");
      return `<li><button type="button" data-course-id="${esc(String(c.courseId))}">
        <div><div class="sr-name">${esc(c.name)}</div><div class="sr-loc">${esc(loc)}</div></div>
        <div class="sr-tags">${tags}</div>
      </button></li>`;
    })
    .join("");
}

function renderCourseHeader(): void {
  const c = state.course;
  const bag = activeBag();
  const bits = [
    c.location,
    c.access ? c.access : "",
    c.altitudeFeet ? `${c.altitudeFeet.toLocaleString()} ft elev` : "",
    `${bag.name}'s bag (Dr ${driverCarryOf(bag)} yds${bag.handicapIndex !== null ? ` · ${bag.handicapIndex} idx` : ""})`,
  ].filter(Boolean);

  const rec = state.recommendedTee ?? c.recommendedTee;
  const recHtml = rec
    ? `<div class="rec-banner"><strong>Recommended tee: ${esc(rec.tee)}${rec.gender ? ` (${rec.gender})` : ""}</strong>${rec.reason ? ` — ${esc(rec.reason)}` : ""}</div>`
    : "";

  elCourseHeader.innerHTML = `
    <div class="course-title-row">
      <h1>${esc(c.name)}</h1>
    </div>
    <div class="course-sub">${bits.map((b) => `<span>${esc(b)}</span>`).join("<span>·</span>")}</div>
    ${recHtml}
  `;

  if (state.availableTees.length > 0) {
    elTeeStrip.hidden = false;
    elTeeStrip.innerHTML = state.availableTees
      .map((t) => {
        const active = t.name === c.tee.name && (!t.gender || !c.tee.gender || t.gender === c.tee.gender);
        const isRec = rec && rec.tee.toLowerCase() === t.name.toLowerCase();
        const details = [
          t.yards ? `${t.yards.toLocaleString()}y` : "",
          t.rating && t.slope ? `${t.rating}/${t.slope}` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return `<button type="button" class="tee-pill" data-tee="${esc(t.name)}" data-gender="${esc(t.gender ?? "")}" aria-pressed="${active}">
          <strong>${esc(t.name)}${t.gender ? ` (${t.gender})` : ""}</strong>
          ${details ? `<span class="mono">${esc(details)}</span>` : ""}
          ${isRec ? `<span class="tee-rec-dot">Fit</span>` : ""}
        </button>`;
      })
      .join("");
  } else {
    elTeeStrip.hidden = true;
  }

  elTermsNote.textContent = c.termsNote ?? "Live GolfKit data (real-time display only, not stored).";
}

function renderSheet(): void {
  const bag = activeBag();
  const c = state.course;
  const plans = c.holes.map((h) => planHole(h, bag, c.altitudeFeet ?? 0));
  const summary = summarizeRound(plans, c);

  const playsDelta = summary.totalPlaysLike - summary.totalYards;
  const playsDeltaText = playsDelta === 0 ? "plays true" : playsDelta > 0 ? `+${playsDelta}y plays-like` : `${playsDelta}y plays-like`;
  const ratingText = c.tee.rating && c.tee.slope ? `${c.tee.rating} / ${c.tee.slope}` : "—";
  const chText =
    c.courseHandicap !== undefined
      ? `CH ${c.courseHandicap} (${summary.totalStrokes} strokes)`
      : bag.handicapIndex !== null
        ? `Idx ${bag.handicapIndex}`
        : "No index set";

  const topClubsHtml = summary.clubUsage
    .slice(0, 5)
    .map((u) => `<span class="club-chip">${esc(u.club.short)}<em>×${u.count}</em></span>`)
    .join("");

  const toughHtml = summary.toughestHoles
    .map((p) => `<span class="club-chip">#${p.hole.hole}<em>SI ${p.hole.strokeIndex ?? "—"}</em></span>`)
    .join("");

  elSummaryGrid.innerHTML = `
    <div class="stat-card">
      <span class="stat-label">Yardage · Par ${summary.totalPar}</span>
      <span class="stat-val">${summary.totalYards.toLocaleString()}y</span>
      <span class="stat-sub">${playsDeltaText}</span>
    </div>
    <div class="stat-card">
      <span class="stat-label">${esc(c.tee.name)} Tees</span>
      <span class="stat-val">${ratingText}</span>
      <span class="stat-sub">${esc(chText)}</span>
    </div>
    <div class="stat-card">
      <span class="stat-label">Workhorse Clubs</span>
      <div class="club-chips">${topClubsHtml || '<span class="stat-sub">—</span>'}</div>
    </div>
    <div class="stat-card">
      <span class="stat-label">Toughest Holes</span>
      <div class="club-chips">${toughHtml || '<span class="stat-sub">—</span>'}</div>
    </div>
  `;

  // Enrich actions for live GolfKit courses that haven't fetched lidar/hazards yet
  const unenrichedFront = c.source === "golfkit" ? c.holes.filter((h) => h.hole <= 9 && !h.enriched).map((h) => h.hole) : [];
  const unenrichedBack = c.source === "golfkit" ? c.holes.filter((h) => h.hole > 9 && !h.enriched).map((h) => h.hole) : [];
  if (unenrichedFront.length > 0 || unenrichedBack.length > 0) {
    elEnrichActions.hidden = false;
    elEnrichActions.innerHTML = [
      unenrichedFront.length > 0
        ? `<button type="button" class="btn-ghost" data-enrich-batch="front">Lidar &amp; hazards: Front 9 (~$0.09)</button>`
        : "",
      unenrichedBack.length > 0
        ? `<button type="button" class="btn-ghost" data-enrich-batch="back">Lidar &amp; hazards: Back 9 (~$0.09)</button>`
        : "",
    ].join("");
  } else {
    elEnrichActions.hidden = true;
    elEnrichActions.innerHTML = "";
  }

  const filtered = plans.filter((p) => {
    if (state.filter === "front") return p.hole.hole <= 9;
    if (state.filter === "back") return p.hole.hole > 9;
    if (state.filter === "danger") return p.dangerLevel !== "green";
    return true;
  });

  if (filtered.length === 0) {
    elHolesGrid.innerHTML = `<p class="hint">No holes match that filter.</p>`;
    return;
  }

  elHolesGrid.innerHTML = filtered
    .map((p) => {
      const h = p.hole;
      const elevBadge =
        p.elevationDeltaYards >= 3
          ? `<span class="elev-up">+${p.elevationDeltaYards}y up</span>`
          : p.elevationDeltaYards <= -3
            ? `<span class="elev-dn">${p.elevationDeltaYards}y dn</span>`
            : "";
      const dots = h.strokesReceived && h.strokesReceived > 0 ? "•".repeat(Math.min(h.strokesReceived, 4)) : "";

      const stepsHtml = p.steps
        .map(
          (s) => `
          <div class="step-row">
            <div class="step-left">
              <span class="step-role">${esc(s.label)}</span>
              <span class="step-club">${esc(s.club.short)}</span>
              <span class="step-carry">${s.club.teeCarry && s.label === "Tee" ? s.club.teeCarry : s.club.carry}y</span>
            </div>
            <span class="step-rem">${s.remainingYards > 12 ? `${s.remainingYards}y left` : "on green"}</span>
          </div>
          ${s.note ? `<div class="step-note">${esc(s.note)}</div>` : ""}
        `,
        )
        .join("");

      const hazardsHtml =
        p.hazardAlerts.length > 0
          ? `<ul class="hazard-list">${p.hazardAlerts
              .map((a) => `<li class="${/^water/i.test(a) ? "water" : ""}">${esc(a)}</li>`)
              .join("")}</ul>`
          : "";

      const greenHtml = p.greenNote ? `<div class="green-note">Green: ${esc(p.greenNote)}</div>` : "";
      const enrichBtn =
        c.source === "golfkit" && !h.enriched
          ? `<button type="button" class="btn-ghost hole-enrich-btn" data-enrich-hole="${h.hole}">+ Load lidar, hazards &amp; green slope (~$0.013)</button>`
          : "";

      return `<article class="hole-card ${p.dangerLevel}">
        <div class="hole-head">
          <div class="hole-id">
            <span class="hole-num">#${h.hole}</span>
            <span class="hole-par">Par ${h.par}</span>
          </div>
          <div class="hole-yards">
            <span>${h.yards}y</span>
            ${p.playsLikeYards !== h.yards ? `<span class="plays-like">→ ${p.playsLikeYards}y</span>` : ""}
            ${elevBadge}
          </div>
        </div>
        <div class="hole-meta">
          ${h.strokeIndex !== undefined ? `<span>SI ${h.strokeIndex}</span>` : ""}
          ${dots ? `<span class="stroke-dots" title="${h.strokesReceived} stroke(s) received">${dots}</span>` : ""}
          ${h.elevationNetFeet !== undefined ? `<span>${h.elevationNetFeet >= 0 ? "+" : ""}${h.elevationNetFeet} ft</span>` : ""}
        </div>
        <div class="steps-list">${stepsHtml}</div>
        ${hazardsHtml}
        ${greenHtml}
        ${enrichBtn}
      </article>`;
    })
    .join("");
}

function renderBagEditor(): void {
  const bag = activeBag();
  elProfileFields.innerHTML = `
    ${bag.sourceNote ? `<p class="dim" style="grid-column: 1 / -1; margin: 0 0 0.25rem; font-size: 0.78rem;">Source: ${esc(bag.sourceNote)}</p>` : ""}
    <div class="field">
      <label for="bag-hcp">Handicap Index</label>
      <input type="number" id="bag-hcp" step="0.1" min="-10" max="54" value="${bag.handicapIndex ?? ""}" placeholder="e.g. 24" />
    </div>
    <div class="field">
      <label for="bag-gender">Tee Fit Gender</label>
      <select id="bag-gender">
        <option value="M" ${bag.gender === "M" ? "selected" : ""}>Men's tees (M)</option>
        <option value="F" ${bag.gender === "F" ? "selected" : ""}>Women's tees (F)</option>
      </select>
    </div>
  `;

  elClubEditor.innerHTML = sortClubs(bag.clubs)
    .map(
      (c) => `<div class="club-row" data-club-id="${esc(c.id)}">
        <span>${esc(c.label)} <small class="dim">(${esc(c.short)})</small></span>
        <input type="number" min="25" max="360" value="${c.carry}" data-carry-input="${esc(c.id)}" aria-label="${esc(c.label)} carry yards" />
        <button type="button" class="club-del" data-del-club="${esc(c.id)}" aria-label="Remove ${esc(c.label)}">×</button>
      </div>`,
    )
    .join("");
}

function renderAll(): void {
  renderPlayerSwitch();
  renderLiveStatus();
  renderSearchResults();
  renderCourseHeader();
  renderSheet();
}

async function selectLiveCourse(courseId: string | number): Promise<void> {
  showError(null);
  state.busy = true;
  elSearchBtn.disabled = true;
  try {
    const bag = activeBag();
    const res = await loadCourseTees({
      courseId,
      driverYards: driverCarryOf(bag),
      handicapIndex: bag.handicapIndex,
      gender: bag.gender,
    });
    addCost(res.costMicros);
    state.searchResults = [];
    state.availableTees = res.tees;
    state.recommendedTee = res.recommendedTee;

    const chosenTee =
      res.tees.find((t) => res.recommendedTee && t.name.toLowerCase() === res.recommendedTee.tee.toLowerCase()) ??
      res.tees.find((t) => t.gender === bag.gender) ??
      res.tees[0];

    if (!chosenTee) {
      throw new Error("GolfKit did not return tee sets for that course.");
    }

    const sheetRes = await loadCourseSheet({
      courseId: res.course.courseId,
      tee: chosenTee.name,
      gender: chosenTee.gender,
      handicapIndex: bag.handicapIndex,
      courseName: res.course.name,
      courseLocation: res.course.location,
      courseAccess: res.course.access,
      altitudeFeet: res.course.altitudeFeet,
    });
    addCost(sheetRes.costMicros);
    state.course = sheetRes.bundle;
    toast(`Loaded ${res.course.name} (${chosenTee.name} tees)`);
  } catch (err) {
    showError(err instanceof Error ? err.message : "Failed to load course.");
  } finally {
    state.busy = false;
    elSearchBtn.disabled = false;
    renderAll();
  }
}

async function switchTee(teeName: string, gender?: Gender): Promise<void> {
  const bag = activeBag();
  if (state.course.source === "sample") {
    state.course = buildSampleCourse(teeName, bag.handicapIndex);
    renderAll();
    return;
  }
  showError(null);
  try {
    const sheetRes = await loadCourseSheet({
      courseId: state.course.courseId,
      tee: teeName,
      gender,
      handicapIndex: bag.handicapIndex,
      courseName: state.course.name,
      courseLocation: state.course.location,
      courseAccess: state.course.access,
      altitudeFeet: state.course.altitudeFeet,
    });
    addCost(sheetRes.costMicros);
    state.course = sheetRes.bundle;
    renderAll();
  } catch (err) {
    showError(err instanceof Error ? err.message : "Could not switch tee set.");
  }
}

async function runEnrich(holeNumbers: number[]): Promise<void> {
  if (state.course.source !== "golfkit" || holeNumbers.length === 0) return;
  showError(null);
  try {
    toast(`Loading lidar & hazards for ${holeNumbers.length} hole${holeNumbers.length > 1 ? "s" : ""}…`);
    const res = await enrichHoles({
      courseId: state.course.courseId,
      holes: holeNumbers,
      tee: state.course.tee.name,
    });
    addCost(res.costMicros);
    state.course = {
      ...state.course,
      holes: state.course.holes.map((h) => {
        const extra = res.enriched[h.hole];
        if (!extra) return h;
        return {
          ...h,
          elevationNetFeet: extra.elevationNetFeet ?? h.elevationNetFeet,
          greenDepthYards: extra.greenDepthYards ?? h.greenDepthYards,
          greenSlope: extra.greenSlope ?? h.greenSlope,
          hazards: extra.hazards.length > 0 ? extra.hazards : h.hazards,
          enriched: true,
        };
      }),
    };
    renderAll();
    toast(`Updated ${holeNumbers.length} hole${holeNumbers.length > 1 ? "s" : ""} (${formatMicros(res.costMicros)})`);
  } catch (err) {
    showError(err instanceof Error ? err.message : "Could not enrich hole data.");
  }
}

/* ---------- event listeners ---------- */

elPlayerSwitch.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-bag]");
  if (!btn) return;
  state.activeBagId = btn.dataset.bag!;
  const bag = activeBag();
  if (state.course.source === "sample") {
    state.course = buildSampleCourse(bag.gender === "F" ? "Forward" : "White", bag.handicapIndex);
  }
  renderAll();
});

elSearchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = elQuery.value.trim();
  if (q.length < 2) return;
  showError(null);
  elSearchBtn.disabled = true;
  try {
    const res = await searchCourses(q);
    addCost(res.costMicros);
    state.searchResults = res.results;
    if (res.results.length === 0) {
      toast("No courses found (not charged)");
    }
    renderSearchResults();
  } catch (err) {
    showError(err instanceof Error ? err.message : "Course search failed.");
  } finally {
    elSearchBtn.disabled = false;
  }
});

elSearchResults.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-course-id]");
  if (!btn) return;
  void selectLiveCourse(btn.dataset.courseId!);
});

elLoadSample.addEventListener("click", () => {
  const bag = activeBag();
  state.searchResults = [];
  state.availableTees = SAMPLE_TEES;
  state.recommendedTee = undefined;
  state.course = buildSampleCourse(bag.gender === "F" ? "Forward" : "White", bag.handicapIndex);
  showError(null);
  renderAll();
  toast("Loaded synthetic sample course");
});

elTeeStrip.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-tee]");
  if (!btn) return;
  const g = btn.dataset.gender === "M" || btn.dataset.gender === "F" ? btn.dataset.gender : undefined;
  void switchTee(btn.dataset.tee!, g);
});

elNineFilter.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-filter]");
  if (!btn) return;
  state.filter = btn.dataset.filter as FilterMode;
  for (const child of elNineFilter.querySelectorAll("button")) {
    child.setAttribute("aria-pressed", String(child === btn));
  }
  renderSheet();
});

elEnrichActions.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-enrich-batch]");
  if (!btn) return;
  const which = btn.dataset.enrichBatch;
  const nums = state.course.holes
    .filter((h) => !h.enriched && (which === "front" ? h.hole <= 9 : h.hole > 9))
    .map((h) => h.hole);
  void runEnrich(nums);
});

elHolesGrid.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-enrich-hole]");
  if (!btn) return;
  const num = Number(btn.dataset.enrichHole);
  if (Number.isFinite(num)) void runEnrich([num]);
});

$<HTMLButtonElement>("print-sheet").addEventListener("click", () => window.print());

$<HTMLButtonElement>("open-bag").addEventListener("click", () => {
  elImportStatus.hidden = true;
  renderBagEditor();
  elBagDialog.showModal();
});
$<HTMLButtonElement>("close-bag").addEventListener("click", () => elBagDialog.close());

elProfileFields.addEventListener("change", (e) => {
  const target = e.target as HTMLInputElement | HTMLSelectElement;
  const bag = activeBag();
  if (target.id === "bag-hcp") {
    const val = target.value.trim() === "" ? null : Number(target.value);
    bag.handicapIndex = val !== null && Number.isFinite(val) ? val : null;
  } else if (target.id === "bag-gender") {
    bag.gender = target.value === "F" ? "F" : "M";
  }
  saveBags(state.bags, localStorage);
  if (state.course.source === "sample") {
    state.course = buildSampleCourse(state.course.tee.name, bag.handicapIndex);
  }
  renderAll();
});

elClubEditor.addEventListener("change", (e) => {
  const input = (e.target as HTMLElement).closest<HTMLInputElement>("input[data-carry-input]");
  if (!input) return;
  const id = input.dataset.carryInput!;
  const val = Math.round(Number(input.value));
  if (!Number.isFinite(val) || val < 25 || val > 360) return;
  const club = activeBag().clubs.find((c) => c.id === id);
  if (!club) return;
  club.carry = val;
  if (club.teeCarry !== undefined) club.teeCarry = val;
  saveBags(state.bags, localStorage);
  renderAll();
});

elClubEditor.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-del-club]");
  if (!btn) return;
  const bag = activeBag();
  if (bag.clubs.length <= 2) {
    toast("Keep at least 2 clubs in the bag");
    return;
  }
  bag.clubs = bag.clubs.filter((c) => c.id !== btn.dataset.delClub);
  saveBags(state.bags, localStorage);
  renderBagEditor();
  renderAll();
});

$<HTMLFormElement>("add-club-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const labelInput = $<HTMLInputElement>("new-club-label");
  const carryInput = $<HTMLInputElement>("new-club-carry");
  const label = labelInput.value.trim();
  const carry = Math.round(Number(carryInput.value));
  if (!label || !Number.isFinite(carry) || carry < 25 || carry > 360) return;
  const id = `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-3)}`;
  const short = label.length <= 4 ? label : label.split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 3);
  activeBag().clubs.push({ id, label, short, carry, offTee: true });
  saveBags(state.bags, localStorage);
  labelInput.value = "";
  carryInput.value = "";
  renderBagEditor();
  renderAll();
});

$<HTMLInputElement>("import-file").addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const imported = parseStockYardageJson(text, state.bags);
    state.bags = imported;
    state.activeBagId = imported[0]!.id;
    saveBags(state.bags, localStorage);
    elImportStatus.hidden = false;
    elImportStatus.textContent = `Imported ${imported.map((p) => `${p.name} (${p.clubs.length} clubs)`).join(", ")}.`;
    renderBagEditor();
    renderAll();
    toast("Imported Stock Yardage bag");
  } catch (err) {
    elImportStatus.hidden = false;
    elImportStatus.textContent = err instanceof Error ? err.message : "Import failed.";
  }
  (e.target as HTMLInputElement).value = "";
});

$<HTMLButtonElement>("reset-bags").addEventListener("click", () => {
  state.bags = defaultBags();
  state.activeBagId = state.bags[0]!.id;
  saveBags(state.bags, localStorage);
  renderBagEditor();
  renderAll();
  toast("Reset bags to defaults");
});

renderAll();
void checkLiveStatus().then((configured) => {
  state.liveConfigured = configured;
  renderLiveStatus();
});
