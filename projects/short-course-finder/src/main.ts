import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "leaflet/dist/leaflet.css";
import "./style.css";

import {
  classifyFromHoles,
  estimateDriveTime,
  formatCost,
  golfNowUrl,
  googleMapsUrl,
  groupCoursesByArea,
  isShortCategory,
  sortCourses,
  weatherForecastUrl,
} from "./classify.ts";
import { checkCourseHoles, checkLiveHealth, scanArea } from "./golfkit-client.ts";
import { CourseMap } from "./map.ts";
import { buildSampleScan } from "./sample.ts";
import { loadSaved, saveSaved, toggleSavedStatus, type SavedMap } from "./saved.ts";
import type { AreaCluster, CourseCategory, FoundCourse, ScanResponse } from "./types.ts";

type FilterMode = "short" | "par3" | "executive" | "saved" | "all";
type SortMode = "category" | "distance" | "yards";
type ViewMode = "courses" | "areas";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>("search-form");
const placeEl = $<HTMLInputElement>("place");
const radiusEl = $<HTMLSelectElement>("radius");
const searchBtn = $<HTMLButtonElement>("search-btn");
const geoBtn = $<HTMLButtonElement>("geo-btn");
const demoBtn = $<HTMLButtonElement>("demo-btn");
const rescanBtn = $<HTMLButtonElement>("search-area-btn");
const statusEl = $("status");
const modePill = $("mode-pill");
const costPill = $("cost-pill");
const sortEl = $<HTMLSelectElement>("sort");
const listEl = $<HTMLOListElement>("course-list");
const filterBtns = [...document.querySelectorAll<HTMLButtonElement>("[data-filter]")];
const viewBtns = [...document.querySelectorAll<HTMLButtonElement>("[data-view]")];
const presetBtns = [...document.querySelectorAll<HTMLButtonElement>("[data-preset]")];

let liveConfigured = false;
let currentScan: ScanResponse | null = null;
let currentAreas: AreaCluster[] = [];
let filterMode: FilterMode = "short";
let sortMode: SortMode = "category";
let viewMode: ViewMode = "courses";
let sessionCostMicros = 0;
let saved: SavedMap = loadSaved();

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (n: number) => n.toLocaleString("en-US");

const CATEGORY_LABEL: Record<CourseCategory, string> = {
  par3: "Par 3",
  executive: "Executive",
  "likely-short": "Likely short",
  regulation: "Regulation",
  unverified: "Unverified",
};

const map = new CourseMap(
  $("map"),
  (id) => {
    const card = listEl.querySelector<HTMLElement>(`[data-id="${id}"]`);
    if (!card && filterMode !== "all") {
      setFilter("all");
    }
    const target = listEl.querySelector<HTMLElement>(`[data-id="${id}"]`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    target?.classList.add("flash");
    setTimeout(() => target?.classList.remove("flash"), 1200);
  },
  (moved) => {
    rescanBtn.hidden = !moved || !liveConfigured;
  },
);

function setStatus(text: string, tone: "info" | "error" = "info") {
  statusEl.textContent = text;
  statusEl.dataset.tone = tone;
}

function updateTelemetry() {
  costPill.textContent = `Session: ${formatCost(sessionCostMicros)}`;
  if (currentScan?.source === "sample") {
    modePill.textContent = "Demo Mode (synthetic)";
    modePill.className = "pill pill-demo";
  } else if (liveConfigured) {
    modePill.textContent = "Live GolfKit";
    modePill.className = "pill pill-live";
  } else {
    modePill.textContent = "No API key (Demo only)";
    modePill.className = "pill";
  }
}

function setFilter(mode: FilterMode) {
  filterMode = mode;
  for (const btn of filterBtns) {
    btn.classList.toggle("active", btn.dataset.filter === mode);
  }
  renderResults(false);
}

function setView(mode: ViewMode, rerender = true) {
  viewMode = mode;
  for (const btn of viewBtns) {
    btn.classList.toggle("active", btn.dataset.view === mode);
  }
  if (rerender) renderResults(false);
}

function visibleCourses(all: FoundCourse[]): FoundCourse[] {
  const filtered = all.filter((c) => {
    if (filterMode === "short") return isShortCategory(c.category);
    if (filterMode === "par3") return c.category === "par3";
    if (filterMode === "executive") return c.category === "executive";
    if (filterMode === "saved") return Boolean(saved[c.id]);
    return true;
  });
  return sortCourses(filtered, sortMode);
}

function renderCounts(all: FoundCourse[]) {
  $("count-short").textContent = String(all.filter((c) => isShortCategory(c.category)).length);
  $("count-par3").textContent = String(all.filter((c) => c.category === "par3").length);
  $("count-exec").textContent = String(all.filter((c) => c.category === "executive").length);
  $("count-saved").textContent = String(all.filter((c) => Boolean(saved[c.id])).length);
  $("count-all").textContent = String(all.length);
}

function renderHoleStrip(c: FoundCourse): string {
  if (!c.holes.length) return "";
  const cells = c.holes
    .map((h) => {
      const cls = h.par === 3 ? "p3" : h.par === 4 ? "p4" : h.par && h.par >= 5 ? "p5" : "";
      const title = `Hole ${h.number}: ${h.par ? `Par ${h.par}` : "Par ?"}${h.yards ? `, ${h.yards} yd` : ""}`;
      return `<span class="hole-cell ${cls}" title="${esc(title)}">${h.par ?? "?"}</span>`;
    })
    .join("");
  return `<div class="hole-strip" aria-label="Hole-by-hole pars">${cells}</div>`;
}

function renderCard(c: FoundCourse): string {
  const loc = [c.city, c.state].filter(Boolean).join(", ");
  const subParts = [loc, `${c.distanceMiles.toFixed(1)} mi`, c.access].filter(Boolean).join(" · ");
  const entry = saved[c.id];

  const metrics: string[] = [];
  if (c.holesCount) metrics.push(`<span><strong>${c.holesCount}</strong> holes</span>`);
  if (c.totalPar) metrics.push(`<span>Par <strong>${c.totalPar}</strong></span>`);
  if (c.totalYards) metrics.push(`<span><strong>${fmt(c.totalYards)}</strong> yd</span>`);
  if (c.minYards && c.maxYards) metrics.push(`<span class="muted">Holes ${c.minYards}–${c.maxYards} yd</span>`);
  const canCheckHoles =
    liveConfigured && currentScan?.source === "golfkit" && c.holeGeometryAvailable && c.holes.length === 0;
  if (!metrics.length) {
    metrics.push(
      canCheckHoles
        ? `<span class="muted">Hole data not checked yet — verify on demand to save API course quota</span>`
        : `<span class="muted">Hole data not mapped yet — matched by course name</span>`,
    );
  }

  return `
    <li class="card" data-id="${esc(c.id)}">
      <div class="card-top">
        <div>
          <h3 class="card-title">${esc(c.name)}</h3>
          <p class="card-sub">${esc(subParts)}</p>
        </div>
        <div class="badges">
          <span class="badge badge-${esc(c.category)}">${esc(CATEGORY_LABEL[c.category])}</span>
        </div>
      </div>
      <div class="metrics">${metrics.join("")}</div>
      ${renderHoleStrip(c)}
      <div class="card-foot">
        <div class="save-btns">
          ${canCheckHoles ? `<button type="button" class="mini-btn" data-check-holes="${esc(c.id)}">Check holes</button>` : ""}
          <button type="button" class="mini-btn ${entry?.status === "want" ? "on-want" : ""}" data-save="want" data-course-id="${esc(c.id)}">
            ${entry?.status === "want" ? "Want to play ✓" : "Want to play"}
          </button>
          <button type="button" class="mini-btn ${entry?.status === "played" ? "on-played" : ""}" data-save="played" data-course-id="${esc(c.id)}">
            ${entry?.status === "played" ? "Played ✓" : "Played"}
          </button>
        </div>
        <div class="card-links">
          <button type="button" class="link-btn" data-focus="${esc(c.id)}">Map</button>
          <a href="${esc(c.grassyUrl)}" target="_blank" rel="noreferrer">Grassy</a>
          <a href="${esc(golfNowUrl(c))}" target="_blank" rel="noreferrer">GolfNow</a>
          <a href="${esc(googleMapsUrl(c))}" target="_blank" rel="noreferrer">Directions</a>
        </div>
      </div>
    </li>
  `;
}

function renderAreaGroup(area: AreaCluster): string {
  const breakdown: string[] = [];
  if (area.par3Count) breakdown.push(`${area.par3Count} Par 3`);
  if (area.executiveCount) breakdown.push(`${area.executiveCount} Exec`);
  if (area.likelyShortCount) breakdown.push(`${area.likelyShortCount} Likely`);

  const distLabel =
    area.maxDistanceMiles - area.minDistanceMiles >= 5
      ? `${Math.round(area.minDistanceMiles)}–${Math.round(area.maxDistanceMiles)} mi`
      : `${Math.round(area.minDistanceMiles)} mi`;
  const subParts = [
    `${distLabel} · ${estimateDriveTime(area.minDistanceMiles)}`,
    breakdown.join(" · "),
    area.otherCities.length ? `incl. ${area.otherCities.slice(0, 3).join(", ")}${area.otherCities.length > 3 ? "…" : ""}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const count = area.courses.length;
  return `
    <li class="area-group" data-area="${esc(area.key)}">
      <div class="area-head">
        <div>
          <h3 class="area-title">
            ${esc(area.label)}
            <span class="area-count ${count >= 2 ? "area-multi" : ""}">${count} ${count === 1 ? "course" : "courses"}</span>
          </h3>
          <p class="area-sub">${esc(subParts)}</p>
        </div>
        <div class="area-actions">
          <button type="button" class="link-btn" data-focus-area="${esc(area.key)}">Map</button>
          <a href="${esc(weatherForecastUrl(area.latitude, area.longitude))}" target="_blank" rel="noreferrer">Weather</a>
        </div>
      </div>
      <ol class="area-courses">
        ${area.courses.map(renderCard).join("")}
      </ol>
    </li>
  `;
}

function renderResults(fitMap = true) {
  if (!currentScan) return;
  renderCounts(currentScan.courses);
  const shown = visibleCourses(currentScan.courses);
  map.render(currentScan.center, shown, fitMap, currentScan.radiusMiles);

  if (!shown.length) {
    currentAreas = [];
    listEl.innerHTML = `<li class="empty">No courses match this filter in ${esc(currentScan.center.label)}. Try widening the radius or switching to "All scanned".</li>`;
    return;
  }

  if (viewMode === "areas") {
    currentAreas = groupCoursesByArea(shown, 25);
    listEl.innerHTML = currentAreas.map(renderAreaGroup).join("");
  } else {
    currentAreas = [];
    listEl.innerHTML = shown.map(renderCard).join("");
  }
}

async function runLiveScan(params: { query?: string; latitude?: number; longitude?: number; label?: string }) {
  const radiusMiles = Number(radiusEl.value) || 25;
  searchBtn.disabled = true;
  rescanBtn.hidden = true;
  setStatus(
    radiusMiles > 120
      ? `Starting ${radiusMiles} mi regional scan via GolfKit (this runs multiple area queries)…`
      : `Scanning courses within ${radiusMiles} mi via GolfKit…`,
  );

  try {
    const res = await scanArea({ ...params, radiusMiles }, (p) => {
      if (p.phase === "geocode") {
        setStatus(`Locating ${params.query ?? "search area"}…`);
      } else if (p.phase === "discover") {
        setStatus(
          `Scanning ${radiusMiles} mi region (${p.done}/${p.total} areas · ${formatCost(p.costMicros)})…`,
        );
      } else if (p.phase === "holes") {
        setStatus(
          `Verifying hole data (${p.done}/${p.total} courses · ${formatCost(p.costMicros)})…`,
        );
      }
    });
    currentScan = res;
    sessionCostMicros += res.costMicros;
    updateTelemetry();

    if (radiusMiles >= 180) {
      setView("areas", false);
    }

    const shortCourses = res.courses.filter((c) => isShortCategory(c.category));
    const shortCount = shortCourses.length;
    const areaCount = groupCoursesByArea(shortCourses, 25).length;
    const areaNote = res.radiusMiles > 100 && shortCount > 0 ? ` across ${areaCount} ${areaCount === 1 ? "area" : "areas"}` : "";
    setStatus(
      `Found ${shortCount} short course${shortCount === 1 ? "" : "s"}${areaNote} within ${res.radiusMiles} mi of ${res.center.label} (${res.scannedCount} public courses found, ${res.holesCheckedCount} hole-checked · ${formatCost(res.costMicros)}).`,
    );
    renderResults(true);
  } catch (err) {
    setStatus(err instanceof Error ? err.message : "Live scan failed.", "error");
  } finally {
    searchBtn.disabled = false;
  }
}

function loadDemo() {
  currentScan = buildSampleScan();
  updateTelemetry();
  setStatus("Showing synthetic Demo Mode courses ($0.00). Enter any city above to run a live GolfKit search.");
  renderResults(true);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const query = placeEl.value.trim();
  if (!query) return;
  if (!liveConfigured) {
    setStatus("Live GolfKit key is not configured on this server. Showing Demo Mode instead.", "error");
    loadDemo();
    return;
  }
  void runLiveScan({ query });
});

demoBtn.addEventListener("click", () => loadDemo());

rescanBtn.addEventListener("click", () => {
  const c = map.getCenter();
  void runLiveScan({ latitude: c.latitude, longitude: c.longitude, label: "Map area" });
});

geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Geolocation is not supported by this browser.", "error");
    return;
  }
  setStatus("Getting your location…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      placeEl.value = `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
      void runLiveScan({ latitude, longitude, label: "Your location" });
    },
    () => setStatus("Location access was denied. Type a city instead.", "error"),
    { timeout: 10000 },
  );
});

for (const btn of filterBtns) {
  btn.addEventListener("click", () => {
    setFilter((btn.dataset.filter as FilterMode) || "short");
  });
}

for (const btn of viewBtns) {
  btn.addEventListener("click", () => {
    setView((btn.dataset.view as ViewMode) || "courses");
  });
}

for (const btn of presetBtns) {
  btn.addEventListener("click", () => {
    const preset = btn.dataset.preset ?? "";
    placeEl.value = preset;
    if (liveConfigured) void runLiveScan({ query: preset });
    else loadDemo();
  });
}

sortEl.addEventListener("change", () => {
  sortMode = (sortEl.value as SortMode) || "category";
  renderResults(false);
});

listEl.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const checkBtn = target.closest<HTMLButtonElement>("[data-check-holes]");
  if (checkBtn && currentScan) {
    const id = checkBtn.dataset.checkHoles;
    const course = id ? currentScan.courses.find((c) => c.id === id) : undefined;
    if (course) {
      checkBtn.disabled = true;
      checkBtn.textContent = "Checking…";
      void checkCourseHoles(course.id)
        .then(({ holes, costMicros }) => {
          sessionCostMicros += costMicros;
          updateTelemetry();
          const stats = classifyFromHoles(course.name, holes);
          Object.assign(course, stats, { holes });
          if (currentScan) currentScan.holesCheckedCount += 1;
          setStatus(
            holes.length
              ? `Verified ${course.name}: ${CATEGORY_LABEL[course.category]} (${holes.length} holes · ${formatCost(costMicros)}).`
              : `No mapped hole data returned for ${course.name} (${formatCost(costMicros)}).`,
          );
          renderResults(false);
        })
        .catch((err) => {
          checkBtn.disabled = false;
          checkBtn.textContent = "Check holes";
          setStatus(err instanceof Error ? err.message : "Could not check holes.", "error");
        });
    }
    return;
  }
  const saveBtn = target.closest<HTMLButtonElement>("[data-save]");
  if (saveBtn) {
    const id = saveBtn.dataset.courseId;
    const status = saveBtn.dataset.save as "want" | "played";
    if (id && (status === "want" || status === "played")) {
      saved = toggleSavedStatus(saved, id, status);
      saveSaved(saved);
      renderResults(false);
    }
    return;
  }
  const focusAreaBtn = target.closest<HTMLButtonElement>("[data-focus-area]");
  if (focusAreaBtn) {
    const key = focusAreaBtn.dataset.focusArea;
    const area = currentAreas.find((a) => a.key === key);
    if (area) {
      map.fitCourses(area.courses);
      $("map").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    return;
  }
  const focusBtn = target.closest<HTMLButtonElement>("[data-focus]");
  if (focusBtn && currentScan) {
    const id = focusBtn.dataset.focus;
    const course = currentScan.courses.find((c) => c.id === id);
    if (course) {
      map.focus(course);
      $("map").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
});

async function init() {
  const forceDemo = new URLSearchParams(window.location.search).get("demo") === "1";
  liveConfigured = await checkLiveHealth();
  updateTelemetry();
  if (liveConfigured && !forceDemo) {
    void runLiveScan({ query: placeEl.value.trim() || "Nashville, TN" });
  } else {
    loadDemo();
  }
}

void init();
