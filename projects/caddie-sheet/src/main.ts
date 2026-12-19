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

/**
 * The course finder is a small state machine so every step of
 * search → pick → build sheet has something visible on screen.
 */
type Finder =
  | { phase: "idle" }
  | { phase: "searching"; query: string }
  | { phase: "results"; query: string; results: CourseSearchResult[] }
  | { phase: "empty"; query: string }
  | { phase: "loading"; course: CourseSearchResult; step: "tees" | "sheet"; previous?: Finder };

interface AppState {
  bags: PlayerBag[];
  activeBagId: string;
  liveConfigured: boolean | null;
  sessionCostMicros: number;
  finder: Finder;
  availableTees: TeeOption[];
  recommendedTee?: TeeRecommendation;
  course: CourseBundle;
  filter: FilterMode;
  /** Key (`name|gender`) of the tee set currently being fetched. */
  teeLoading?: string;
  /** Holes currently fetching lidar / hazards / green slope. */
  enriching: Set<number>;
}

const initialBags = loadBags(typeof localStorage !== "undefined" ? localStorage : undefined);
const initialBag = initialBags[0]!;

const state: AppState = {
  bags: initialBags,
  activeBagId: initialBag.id,
  liveConfigured: null,
  sessionCostMicros: 0,
  finder: { phase: "idle" },
  availableTees: SAMPLE_TEES,
  course: buildSampleCourse(initialBag.gender === "F" ? "Forward" : "White", initialBag.handicapIndex),
  filter: "all",
  enriching: new Set(),
};

/** Incremented on every search / course load so late responses never overwrite newer ones. */
let requestToken = 0;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const elPlayerSwitch = $<HTMLDivElement>("player-switch");
const elLiveStatus = $<HTMLSpanElement>("live-status");
const elCostMeter = $<HTMLSpanElement>("cost-meter");
const elError = $<HTMLDivElement>("error-banner");
const elSearchForm = $<HTMLFormElement>("search-form");
const elQuery = $<HTMLInputElement>("course-query");
const elSearchBtn = $<HTMLButtonElement>("search-btn");
const elLoadSample = $<HTMLButtonElement>("load-sample");
const elFinder = $<HTMLDivElement>("search-results");
const elSrStatus = $<HTMLParagraphElement>("sr-status");
const elCourseHeader = $<HTMLElement>("course-header");
const elTeeStrip = $<HTMLElement>("tee-strip");
const elSummaryGrid = $<HTMLElement>("summary-grid");
const elControlsBar = $<HTMLElement>("controls-bar");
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

function locationOf(c: CourseSearchResult): string {
  return [c.city, c.state, c.country].filter(Boolean).join(", ");
}

function teeKey(name: string, gender?: string): string {
  return `${name.toLowerCase()}|${gender ?? ""}`;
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

function announce(msg: string): void {
  elSrStatus.textContent = msg;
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
  elCostMeter.textContent = `${formatMicros(state.sessionCostMicros)} spent`;
}

/* ---------- render ---------- */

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
    elLiveStatus.textContent = "GolfKit live";
  } else {
    elLiveStatus.className = "status-pill demo";
    elLiveStatus.textContent = "Demo mode (no API key)";
  }
}

function renderFinder(): void {
  const f = state.finder;
  const searching = f.phase === "searching";
  elSearchBtn.dataset.busy = String(searching);
  elSearchBtn.disabled = searching || f.phase === "loading";
  elSearchBtn.querySelector(".btn-label")!.textContent = searching ? "Searching" : "Search";

  if (f.phase === "idle" || f.phase === "loading") {
    elFinder.hidden = true;
    elFinder.innerHTML = "";
    return;
  }

  elFinder.hidden = false;

  if (f.phase === "searching") {
    elFinder.setAttribute("aria-busy", "true");
    elFinder.innerHTML = `
      <div class="finder-head"><span>Searching for “${esc(f.query)}”</span></div>
      <ul class="result-list" aria-hidden="true">
        ${'<li class="result-skel"><span class="skel w60"></span><span class="skel w35"></span></li>'.repeat(3)}
      </ul>`;
    return;
  }

  elFinder.removeAttribute("aria-busy");

  if (f.phase === "empty") {
    elFinder.innerHTML = `
      <div class="finder-head"><span>No courses match “${esc(f.query)}”</span><button type="button" class="link-btn" data-finder-clear>Clear</button></div>
      <p class="finder-empty">Try the course name without “Golf Club”, or add a city or state. Empty searches aren't charged.</p>`;
    return;
  }

  const count = f.results.length;
  elFinder.innerHTML = `
    <div class="finder-head">
      <span>${count} course${count === 1 ? "" : "s"} · tap one to build the sheet</span>
      <button type="button" class="link-btn" data-finder-clear>Clear</button>
    </div>
    <ul class="result-list" aria-label="Course search results">
      ${f.results
        .map((c) => {
          const tags = [
            c.holes ? `<span class="sr-tag">${c.holes} holes</span>` : "",
            c.hasGeometry ? `<span class="sr-tag mapped">Mapped</span>` : "",
            c.access ? `<span class="sr-tag">${esc(c.access)}</span>` : "",
          ].join("");
          return `<li><button type="button" class="result-btn" data-course-id="${esc(String(c.courseId))}">
            <span class="sr-main">
              <span class="sr-name">${esc(c.name)}</span>
              <span class="sr-loc">${esc(locationOf(c))}</span>
              ${tags ? `<span class="sr-tags">${tags}</span>` : ""}
            </span>
            <svg class="sr-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
          </button></li>`;
        })
        .join("")}
    </ul>`;
}

function renderLoadingHeader(f: Extract<Finder, { phase: "loading" }>): void {
  const steps: { id: "tees" | "sheet"; label: string }[] = [
    { id: "tees", label: "Finding tee sets" },
    { id: "sheet", label: "Building the 18-hole plan" },
  ];
  const activeIdx = steps.findIndex((s) => s.id === f.step);
  elCourseHeader.setAttribute("aria-busy", "true");
  elCourseHeader.innerHTML = `
    <div class="course-title-row">
      <h1>${esc(f.course.name)}</h1>
    </div>
    <div class="course-sub"><span>${esc(locationOf(f.course))}</span></div>
    <ol class="load-steps">
      ${steps
        .map((s, i) => {
          const status = i < activeIdx ? "done" : i === activeIdx ? "active" : "todo";
          return `<li class="${status}"><span class="step-dot" aria-hidden="true"></span>${esc(s.label)}${status === "active" ? "…" : ""}</li>`;
        })
        .join("")}
    </ol>
    <button type="button" class="link-btn" data-cancel-load>Cancel</button>
  `;
  elTeeStrip.hidden = true;
  elControlsBar.hidden = true;
  elSummaryGrid.innerHTML = `${'<div class="stat-card skel-card"><span class="skel w40"></span><span class="skel w70 tall"></span><span class="skel w50"></span></div>'.repeat(4)}`;
  elHolesGrid.innerHTML = `${'<div class="hole-card skel-card"><span class="skel w30 tall"></span><span class="skel w100 row"></span><span class="skel w100 row"></span><span class="skel w60"></span></div>'.repeat(4)}`;
  elHolesGrid.setAttribute("aria-busy", "true");
}

function renderCourseHeader(): void {
  if (state.finder.phase === "loading") {
    renderLoadingHeader(state.finder);
    return;
  }
  elCourseHeader.removeAttribute("aria-busy");
  elControlsBar.hidden = false;

  const c = state.course;
  const bag = activeBag();
  const longest = sortClubs(bag.clubs)[0];
  const bits = [
    c.location,
    c.access ?? "",
    c.altitudeFeet ? `${c.altitudeFeet.toLocaleString()} ft elev` : "",
  ].filter(Boolean);

  const bagLine = `${bag.name}'s bag · ${longest ? `${longest.short} ${driverCarryOf(bag)}y longest` : "no clubs"}${bag.handicapIndex !== null ? ` · ${bag.handicapIndex} index` : ""}`;

  const rec = state.recommendedTee ?? c.recommendedTee;
  const recHtml = rec
    ? `<p class="rec-banner"><strong>${esc(rec.tee)}${rec.gender ? ` (${rec.gender})` : ""} tees fit ${esc(bag.name)}.</strong>${rec.reason ? ` ${esc(rec.reason)}` : ""}</p>`
    : "";

  elCourseHeader.innerHTML = `
    <div class="course-title-row">
      <h1 tabindex="-1">${esc(c.name)}</h1>
      ${c.source === "sample" ? '<span class="badge">Sample</span>' : '<span class="badge live">Live</span>'}
    </div>
    <div class="course-sub">${bits.map((b) => `<span>${esc(b)}</span>`).join("")}</div>
    <div class="course-bag"><button type="button" class="link-btn" data-open-bag>${esc(bagLine)}</button></div>
    ${recHtml}
  `;

  if (state.availableTees.length > 0) {
    elTeeStrip.hidden = false;
    elTeeStrip.innerHTML = `<span class="strip-label">Tees</span><div class="tee-scroller">${state.availableTees
      .map((t) => {
        const active = t.name === c.tee.name && (!t.gender || !c.tee.gender || t.gender === c.tee.gender);
        const isRec = rec && rec.tee.toLowerCase() === t.name.toLowerCase();
        const loading = state.teeLoading === teeKey(t.name, t.gender);
        const details = [t.yards ? `${t.yards.toLocaleString()}y` : "", t.rating && t.slope ? `${t.rating}/${t.slope}` : ""]
          .filter(Boolean)
          .join(" · ");
        return `<button type="button" class="tee-pill${loading ? " is-loading" : ""}" data-tee="${esc(t.name)}" data-gender="${esc(t.gender ?? "")}" aria-pressed="${active}"${state.teeLoading ? " disabled" : ""}>
          <span class="tee-name">${esc(t.name)}${t.gender ? ` <small>${t.gender}</small>` : ""}${isRec ? '<span class="tee-fit">Fit</span>' : ""}</span>
          ${details ? `<span class="mono">${esc(details)}</span>` : ""}
          ${loading ? '<span class="spinner" aria-hidden="true"></span>' : ""}
        </button>`;
      })
      .join("")}</div>`;
    // Bring the active tee into view inside the sideways scroller (without moving the page).
    const scroller = elTeeStrip.querySelector<HTMLElement>(".tee-scroller");
    const activePill = scroller?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (scroller && activePill && scroller.scrollWidth > scroller.clientWidth) {
      const pad = parseFloat(getComputedStyle(scroller).paddingLeft) || 0;
      scroller.scrollLeft = Math.max(0, activePill.offsetLeft - scroller.offsetLeft - pad - 40);
    }
  } else {
    elTeeStrip.hidden = true;
  }

  elTermsNote.textContent = c.termsNote ?? "Live GolfKit data (real-time display only, not stored).";
}

function renderSheet(): void {
  if (state.finder.phase === "loading") return;
  elHolesGrid.toggleAttribute("aria-busy", Boolean(state.teeLoading));
  elHolesGrid.classList.toggle("is-stale", Boolean(state.teeLoading));
  elSummaryGrid.classList.toggle("is-stale", Boolean(state.teeLoading));

  const bag = activeBag();
  const c = state.course;
  const plans = c.holes.map((h) => planHole(h, bag, c.altitudeFeet ?? 0));
  const summary = summarizeRound(plans, c);

  const playsDelta = summary.totalPlaysLike - summary.totalYards;
  const playsDeltaText = playsDelta === 0 ? "Plays true" : `Plays ${summary.totalPlaysLike.toLocaleString()}y (${playsDelta > 0 ? "+" : ""}${playsDelta})`;
  const ratingText = c.tee.rating && c.tee.slope ? `${c.tee.rating}/${c.tee.slope}` : "n/a";
  const chText =
    c.courseHandicap !== undefined
      ? `CH ${c.courseHandicap} · ${summary.totalStrokes} strokes`
      : bag.handicapIndex !== null
        ? `Index ${bag.handicapIndex}`
        : "Set an index in Bag";

  const topClubsHtml = summary.clubUsage
    .slice(0, 5)
    .map((u) => `<span class="club-chip">${esc(u.club.short)}<em>×${u.count}</em></span>`)
    .join("");

  const toughHtml = summary.toughestHoles
    .map((p) => `<span class="club-chip">#${p.hole.hole}${p.hole.strokeIndex !== undefined ? `<em>SI ${p.hole.strokeIndex}</em>` : ""}</span>`)
    .join("");

  elSummaryGrid.innerHTML = `
    <div class="stat-card">
      <span class="stat-label">Par ${summary.totalPar}</span>
      <span class="stat-val">${summary.totalYards.toLocaleString()}y</span>
      <span class="stat-sub">${playsDeltaText}</span>
    </div>
    <div class="stat-card">
      <span class="stat-label">${esc(c.tee.name)} rating</span>
      <span class="stat-val">${ratingText}</span>
      <span class="stat-sub">${esc(chText)}</span>
    </div>
    <div class="stat-card">
      <span class="stat-label">Most used</span>
      <div class="club-chips">${topClubsHtml || '<span class="stat-sub">None</span>'}</div>
    </div>
    <div class="stat-card">
      <span class="stat-label">Toughest</span>
      <div class="club-chips">${toughHtml || '<span class="stat-sub">None</span>'}</div>
    </div>
  `;

  // Batch lidar / hazards for live courses that haven't fetched them yet.
  const pending = (h: { hole: number; enriched?: boolean }) => c.source === "golfkit" && !h.enriched;
  const front = c.holes.filter((h) => h.hole <= 9 && pending(h));
  const back = c.holes.filter((h) => h.hole > 9 && pending(h));
  const batchBtn = (which: "front" | "back", holes: typeof front) => {
    if (holes.length === 0) return "";
    const busy = holes.every((h) => state.enriching.has(h.hole));
    const label = which === "front" ? "Front 9" : "Back 9";
    return `<button type="button" class="btn-ghost${busy ? " is-loading" : ""}" data-enrich-batch="${which}"${busy ? " disabled" : ""}>
      ${busy ? `<span class="spinner" aria-hidden="true"></span>Loading ${label}…` : `+ ${label} <span class="price">~$0.09</span>`}
    </button>`;
  };
  if (front.length > 0 || back.length > 0) {
    elEnrichActions.hidden = false;
    elEnrichActions.innerHTML = `<p class="enrich-label">Add lidar elevation, hazards &amp; green slopes</p><div class="enrich-btns">${batchBtn("front", front)}${batchBtn("back", back)}</div>`;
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
    elHolesGrid.innerHTML = `<p class="finder-empty">No trouble holes for this bag on these tees. Nice draw.</p>`;
    return;
  }

  const levelLabel = { green: "", caution: "Caution", danger: "Trouble" } as const;

  elHolesGrid.innerHTML = filtered
    .map((p) => {
      const h = p.hole;
      const elevBadge =
        p.elevationDeltaYards >= 3
          ? `<span class="elev-up">▲${p.elevationDeltaYards}y</span>`
          : p.elevationDeltaYards <= -3
            ? `<span class="elev-dn">▼${Math.abs(p.elevationDeltaYards)}y</span>`
            : "";
      const dots = h.strokesReceived && h.strokesReceived > 0 ? "•".repeat(Math.min(h.strokesReceived, 4)) : "";
      const enriching = state.enriching.has(h.hole);

      const stepsHtml = p.steps
        .map(
          (s) => `
          <li class="step-row">
            <span class="step-role">${esc(s.label)}</span>
            <span class="step-club">${esc(s.club.short)}</span>
            <span class="step-carry">${s.club.teeCarry && s.label === "Tee" ? s.club.teeCarry : s.club.carry}y</span>
            <span class="step-rem">${s.remainingYards > 12 ? `${s.remainingYards}y left` : "on green"}</span>
            ${s.note ? `<span class="step-note">${esc(s.note)}</span>` : ""}
          </li>`,
        )
        .join("");

      const hazardsHtml =
        p.hazardAlerts.length > 0
          ? `<ul class="hazard-list">${p.hazardAlerts
              .map((a) => `<li class="${/^water/i.test(a) ? "water" : ""}">${esc(a)}</li>`)
              .join("")}</ul>`
          : "";

      const greenHtml = p.greenNote ? `<p class="green-note"><span>Green</span>${esc(p.greenNote)}</p>` : "";
      const enrichHtml =
        c.source === "golfkit" && !h.enriched
          ? enriching
            ? `<div class="enrich-pending" aria-live="polite"><span class="spinner" aria-hidden="true"></span>Loading lidar, hazards &amp; green…</div>`
            : `<button type="button" class="hole-enrich-btn" data-enrich-hole="${h.hole}">+ Lidar, hazards &amp; green <span class="price">~$0.013</span></button>`
          : "";

      return `<article class="hole-card is-${p.dangerLevel}" aria-label="Hole ${h.hole}">
        <header class="hole-head">
          <span class="hole-num">${h.hole}</span>
          <div class="hole-id">
            <span class="hole-par">Par ${h.par}${h.strokeIndex !== undefined ? ` · SI ${h.strokeIndex}` : ""}${dots ? ` <span class="stroke-dots" title="${h.strokesReceived} stroke(s) received">${dots}</span>` : ""}</span>
            ${levelLabel[p.dangerLevel] ? `<span class="level-chip">${levelLabel[p.dangerLevel]}</span>` : ""}
          </div>
          <div class="hole-yards">
            <span class="yd">${h.yards}<small>y</small></span>
            ${p.playsLikeYards !== h.yards ? `<span class="plays-like">plays ${p.playsLikeYards}</span>` : ""}
            ${elevBadge}
          </div>
        </header>
        <ol class="steps-list">${stepsHtml}</ol>
        ${hazardsHtml}
        ${greenHtml}
        ${enrichHtml}
      </article>`;
    })
    .join("");
}

function renderBagEditor(): void {
  const bag = activeBag();
  elProfileFields.innerHTML = `
    ${bag.sourceNote ? `<p class="source-note">Source: ${esc(bag.sourceNote)}</p>` : ""}
    <div class="field">
      <label for="bag-hcp">Handicap index</label>
      <input type="number" id="bag-hcp" step="0.1" min="-10" max="54" inputmode="decimal" value="${bag.handicapIndex ?? ""}" placeholder="e.g. 24" />
    </div>
    <div class="field">
      <label for="bag-gender">Tee fit</label>
      <select id="bag-gender">
        <option value="M" ${bag.gender === "M" ? "selected" : ""}>Men's tees</option>
        <option value="F" ${bag.gender === "F" ? "selected" : ""}>Women's tees</option>
      </select>
    </div>
  `;

  elClubEditor.innerHTML = `<div class="club-head"><span>Club</span><span>Carry</span></div>${sortClubs(bag.clubs)
    .map(
      (c) => `<div class="club-row" data-club-id="${esc(c.id)}">
        <span class="club-name">${esc(c.label)} <small>${esc(c.short)}</small></span>
        <input type="number" min="25" max="360" inputmode="numeric" value="${c.carry}" data-carry-input="${esc(c.id)}" aria-label="${esc(c.label)} carry yards" />
        <button type="button" class="club-del" data-del-club="${esc(c.id)}" aria-label="Remove ${esc(c.label)}">×</button>
      </div>`,
    )
    .join("")}`;
}

function renderAll(): void {
  renderPlayerSwitch();
  renderLiveStatus();
  renderFinder();
  renderCourseHeader();
  renderSheet();
}

function revealCourse(focus: boolean): void {
  const top = elCourseHeader.getBoundingClientRect().top;
  if (top < 0 || top > window.innerHeight * 0.5) {
    elCourseHeader.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }
  if (focus) elCourseHeader.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
}

/* ---------- flows ---------- */

async function runSearch(query: string): Promise<void> {
  const token = ++requestToken;
  showError(null);
  state.finder = { phase: "searching", query };
  renderFinder();
  announce(`Searching for ${query}`);
  try {
    const res = await searchCourses(query);
    if (token !== requestToken) return;
    addCost(res.costMicros);
    state.finder =
      res.results.length > 0 ? { phase: "results", query, results: res.results } : { phase: "empty", query };
    announce(res.results.length > 0 ? `${res.results.length} courses found` : "No courses found");
  } catch (err) {
    if (token !== requestToken) return;
    state.finder = { phase: "idle" };
    showError(err instanceof Error ? err.message : "Course search failed.");
  }
  renderFinder();
}

async function selectLiveCourse(courseId: string): Promise<void> {
  const prev = state.finder;
  const picked = prev.phase === "results" ? prev.results.find((c) => String(c.courseId) === courseId) : undefined;
  if (!picked) return;

  const token = ++requestToken;
  showError(null);
  state.finder = { phase: "loading", course: picked, step: "tees", previous: prev };
  state.filter = "all";
  syncFilterButtons();
  renderAll();
  revealCourse(false);
  announce(`Loading ${picked.name}`);

  try {
    const bag = activeBag();
    const res = await loadCourseTees({
      courseId: picked.courseId,
      driverYards: driverCarryOf(bag),
      handicapIndex: bag.handicapIndex,
      gender: bag.gender,
    });
    if (token !== requestToken) return;
    addCost(res.costMicros);

    const chosenTee =
      res.tees.find((t) => res.recommendedTee && t.name.toLowerCase() === res.recommendedTee.tee.toLowerCase()) ??
      res.tees.find((t) => t.gender === bag.gender) ??
      res.tees[0];
    if (!chosenTee) throw new Error("GolfKit did not return tee sets for that course.");

    state.finder = { phase: "loading", course: picked, step: "sheet", previous: prev };
    renderCourseHeader();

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
    if (token !== requestToken) return;
    addCost(sheetRes.costMicros);

    state.availableTees = res.tees;
    state.recommendedTee = res.recommendedTee;
    state.course = sheetRes.bundle;
    state.finder = { phase: "idle" };
    elQuery.value = "";
    renderAll();
    revealCourse(true);
    const cost = res.costMicros + sheetRes.costMicros;
    toast(`Sheet ready · ${chosenTee.name} tees${cost ? ` · ${formatMicros(cost)}` : ""}`);
    announce(`${res.course.name} loaded on the ${chosenTee.name} tees`);
  } catch (err) {
    if (token !== requestToken) return;
    // Put the result list back so another course can be picked right away.
    state.finder = prev;
    renderAll();
    showError(`Couldn't load ${picked.name}. ${err instanceof Error ? err.message : ""}`.trim());
  }
}

function cancelLoad(): void {
  if (state.finder.phase !== "loading") return;
  requestToken++;
  state.finder = state.finder.previous ?? { phase: "idle" };
  renderAll();
}

async function switchTee(teeName: string, gender?: Gender): Promise<void> {
  const bag = activeBag();
  if (state.course.source === "sample") {
    state.course = buildSampleCourse(teeName, bag.handicapIndex);
    renderAll();
    return;
  }
  const courseId = state.course.courseId;
  showError(null);
  state.teeLoading = teeKey(teeName, gender);
  renderCourseHeader();
  renderSheet();
  try {
    const sheetRes = await loadCourseSheet({
      courseId,
      tee: teeName,
      gender,
      handicapIndex: bag.handicapIndex,
      courseName: state.course.name,
      courseLocation: state.course.location,
      courseAccess: state.course.access,
      altitudeFeet: state.course.altitudeFeet,
    });
    if (state.course.courseId !== courseId) return;
    addCost(sheetRes.costMicros);
    state.course = sheetRes.bundle;
    toast(`Switched to ${teeName} tees`);
  } catch (err) {
    showError(err instanceof Error ? err.message : "Could not switch tee set.");
  } finally {
    state.teeLoading = undefined;
    renderAll();
  }
}

async function runEnrich(holeNumbers: number[]): Promise<void> {
  const holes = holeNumbers.filter((n) => !state.enriching.has(n));
  if (state.course.source !== "golfkit" || holes.length === 0) return;
  const courseId = state.course.courseId;
  showError(null);
  for (const n of holes) state.enriching.add(n);
  renderSheet();
  try {
    const res = await enrichHoles({ courseId, holes, tee: state.course.tee.name });
    if (state.course.courseId !== courseId) return;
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
    toast(`Updated ${holes.length} hole${holes.length > 1 ? "s" : ""} · ${formatMicros(res.costMicros)}`);
  } catch (err) {
    showError(err instanceof Error ? err.message : "Could not load lidar and hazard data.");
  } finally {
    for (const n of holes) state.enriching.delete(n);
    renderSheet();
  }
}

function syncFilterButtons(): void {
  for (const child of elNineFilter.querySelectorAll<HTMLButtonElement>("button")) {
    child.setAttribute("aria-pressed", String(child.dataset.filter === state.filter));
  }
}

function openBag(): void {
  elImportStatus.hidden = true;
  renderBagEditor();
  elBagDialog.showModal();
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

elSearchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = elQuery.value.trim();
  if (q.length < 2) {
    elQuery.focus();
    return;
  }
  // Drop the on-screen keyboard so results aren't hidden behind it.
  elQuery.blur();
  void runSearch(q);
});

elQuery.addEventListener("input", () => {
  // Native clear (×) on type=search empties the field: close stale results too.
  if (elQuery.value === "" && (state.finder.phase === "results" || state.finder.phase === "empty")) {
    state.finder = { phase: "idle" };
    renderFinder();
  }
});

elFinder.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  if (target.closest("[data-finder-clear]")) {
    requestToken++;
    state.finder = { phase: "idle" };
    elQuery.value = "";
    renderFinder();
    elQuery.focus();
    return;
  }
  const btn = target.closest<HTMLButtonElement>("button[data-course-id]");
  if (btn) void selectLiveCourse(btn.dataset.courseId!);
});

elCourseHeader.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  if (target.closest("[data-cancel-load]")) cancelLoad();
  else if (target.closest("[data-open-bag]")) openBag();
});

elLoadSample.addEventListener("click", () => {
  const bag = activeBag();
  requestToken++;
  state.finder = { phase: "idle" };
  state.availableTees = SAMPLE_TEES;
  state.recommendedTee = undefined;
  state.course = buildSampleCourse(bag.gender === "F" ? "Forward" : "White", bag.handicapIndex);
  showError(null);
  renderAll();
  revealCourse(true);
  toast("Loaded the sample course");
});

elTeeStrip.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-tee]");
  if (!btn || btn.getAttribute("aria-pressed") === "true") return;
  const g = btn.dataset.gender === "M" || btn.dataset.gender === "F" ? btn.dataset.gender : undefined;
  void switchTee(btn.dataset.tee!, g);
});

elNineFilter.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-filter]");
  if (!btn) return;
  state.filter = btn.dataset.filter as FilterMode;
  syncFilterButtons();
  renderSheet();
  // Keep the filter bar in view when it's stuck to the top.
  const barTop = elControlsBar.getBoundingClientRect().top;
  if (barTop <= 1) {
    window.scrollTo({ top: window.scrollY + elHolesGrid.getBoundingClientRect().top - elControlsBar.offsetHeight - 8 });
  }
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

$<HTMLButtonElement>("open-bag").addEventListener("click", openBag);
$<HTMLButtonElement>("close-bag").addEventListener("click", () => elBagDialog.close());
// Tap on the backdrop closes the sheet.
elBagDialog.addEventListener("click", (e) => {
  if (e.target === elBagDialog) elBagDialog.close();
});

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
