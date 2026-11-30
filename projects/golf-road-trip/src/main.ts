import "leaflet/dist/leaflet.css";
import "./style.css";
import { drivingRoute, fetchTees, geocode, RateLimited, type Place, type Route } from "./api.ts";
import { extrasText, unpackExtras, type PackedExtras } from "./extras.ts";
import { fromRow, golfNowUrl, isPar3Course, photosUrl, typeLabel, type Course, type CourseFile } from "./courses.ts";
import { isReachable, reach, type Reach } from "./geo.ts";
import { TripMap } from "./map.ts";
import { autoPlan, layoutDays, orderStops, whyNot, type Layout, type Stop, type TripRules, type WhyNot } from "./plan.ts";
import { beginnerScore, type Score } from "./score.ts";
import { teeSlope, unpackTee, type PackedTee, type Tee } from "./tees.ts";

interface Candidate {
  course: Course;
  reach: Reach;
  /** Undefined until looked up; an empty list means OpenGolfAPI has no tees for it. */
  tees: Tee[] | undefined;
  score: Score | null;
}

interface Trip {
  start: Place;
  end: Place;
  roundTrip: boolean;
  rules: TripRules;
  route: Route;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>("trip");
const statusEl = $("status");
const listEl = $<HTMLOListElement>("list");
const planEl = $("plan-body");
const teeStatus = $("tee-status");
const moreBtn = $<HTMLButtonElement>("more");
const sortEl = $<HTMLSelectElement>("sort");
const unscoredEl = $<HTMLInputElement>("unscored");
const roundTripEl = $<HTMLInputElement>("roundtrip");
const toEl = $<HTMLInputElement>("to");

const PRESETS = {
  stpete: { from: "St. Petersburg, FL", to: "Martinsville, VA", roundtrip: false, days: 4, rounds: 1, hours: 5 },
  nashville: { from: "Nashville, TN", to: "Nashville, TN", roundtrip: true, days: 3, rounds: 1, hours: 4 },
};
const PAGE = 40;
const TEE_BATCH = 30;

let courses: Course[] = [];
const teeStore = new Map<string, Tee[]>();
const extrasStore = new Map<string, string>();
let trip: Trip | null = null;
let candidates: Candidate[] = [];
let planIds: string[] = [];
let picked: WhyNot[] = [];
let realLegs: { key: string; legs: number[] } | null = null;
let shown = PAGE;
let teesBusy = false;
let teesBlocked = false;

const fmt = (n: number) => n.toLocaleString("en-US");
const hrs = (h: number) => `${h < 9.95 ? h.toFixed(1) : Math.round(h)} h`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const byId = (id: string) => candidates.find((c) => c.course.id === id);

const map = new TripMap($("map"), (id) => {
  const row = listEl.querySelector<HTMLElement>(`[data-id="${id}"]`);
  if (!row) {
    shown = candidates.length;
    renderList();
  }
  const target = listEl.querySelector<HTMLElement>(`[data-id="${id}"]`);
  target?.scrollIntoView({ behavior: "smooth", block: "center" });
  target?.classList.add("flash");
  setTimeout(() => target?.classList.remove("flash"), 1200);
});

function setStatus(text: string, tone: "info" | "error" = "info") {
  statusEl.textContent = text;
  statusEl.dataset.tone = tone;
}

function readForm() {
  const data = new FormData(form);
  const num = (k: string, fallback: number) => {
    const v = Number(data.get(k));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };
  const roundtrip = roundTripEl.checked;
  const from = String(data.get("from") ?? "").trim();
  return {
    from,
    to: roundtrip ? from : String(data.get("to") ?? "").trim(),
    roundtrip,
    days: Math.min(14, Math.round(num("days", 3))),
    rounds: Math.min(3, Math.round(num("rounds", 1))),
    hours: Math.min(14, num("hours", 5)),
  };
}

function fillForm(v: Partial<ReturnType<typeof readForm>>) {
  const set = (id: string, val: unknown) => {
    if (val != null) $<HTMLInputElement>(id).value = String(val);
  };
  set("from", v.from);
  set("to", v.to);
  set("days", v.days);
  set("rounds", v.rounds);
  set("hours", v.hours);
  if (v.roundtrip != null) roundTripEl.checked = v.roundtrip;
  syncRoundTrip();
}

function syncRoundTrip() {
  toEl.disabled = roundTripEl.checked;
  if (roundTripEl.checked) toEl.value = $<HTMLInputElement>("from").value;
}

function saveUrl() {
  const v = readForm();
  const q = new URLSearchParams({ from: v.from, days: String(v.days), rounds: String(v.rounds), hours: String(v.hours) });
  if (v.roundtrip) q.set("roundtrip", "1");
  else q.set("to", v.to);
  if (planIds.length) q.set("plan", planIds.join(","));
  history.replaceState(null, "", `?${q}`);
}

async function loadData() {
  const [c, t, x] = await Promise.all([
    fetch("/data/courses.json").then((r) => r.json() as Promise<CourseFile>),
    fetch("/data/tees.json").then((r): Promise<Record<string, PackedTee[]>> => (r.ok ? r.json() : Promise.resolve({}))),
    fetch("/data/extras.json")
      .then((r): Promise<Record<string, PackedExtras>> => (r.ok ? r.json() : Promise.resolve({})))
      .catch(() => ({})),
  ]);
  courses = c.rows.map(fromRow);
  for (const [id, packed] of Object.entries(t)) teeStore.set(id, packed.map(unpackTee));
  for (const [id, packed] of Object.entries(x)) {
    const text = extrasText(unpackExtras(packed));
    if (text) extrasStore.set(id, text);
  }
}

function scoreFor(c: Course, tees: Tee[] | undefined) {
  return tees ? beginnerScore(tees, c.holes) : null;
}

async function search(keepPlan: string[] = []) {
  const v = readForm();
  if (!v.from || !v.to) return;
  setStatus("Finding your route…");
  try {
    const [start, end] = await Promise.all([geocode(v.from), geocode(v.to)]);
    const roundTrip = v.roundtrip || (Math.abs(start.lat - end.lat) < 1e-3 && Math.abs(start.lng - end.lng) < 1e-3);
    const route: Route = roundTrip
      ? { line: [[start.lat, start.lng]], legs: [0], hours: 0, miles: 0 }
      : await drivingRoute([start, end]);
    const rules = { days: v.days, roundsPerDay: v.rounds, hoursPerDay: v.hours };
    trip = { start, end, roundTrip, rules, route };
    candidates = courses
      .map((course) => ({ course, reach: reach(start, end, course) }))
      .filter((c) => isReachable(c.reach, rules.days, rules.hoursPerDay))
      .map(({ course, reach: r }) => {
        const tees = teeStore.get(course.id);
        return { course, reach: r, tees, score: scoreFor(course, tees) };
      });
    const ids = new Set(candidates.map((c) => c.course.id));
    planIds = keepPlan.filter((id) => ids.has(id));
    picked = [];
    shown = PAGE;
    const budget = rules.days * rules.hoursPerDay;
    setStatus(
      roundTrip
        ? `${fmt(candidates.length)} courses within ${hrs(budget / 2)} of ${start.label}, so you can get there and back in ${rules.days} days at ${hrs(rules.hoursPerDay)} a day.`
        : `${route.miles.toFixed(0)} mi, ${hrs(route.hours)} of straight driving. ${fmt(candidates.length)} courses fit inside your ${hrs(budget)} of driving over ${rules.days} days.`,
    );
    const line: [number, number][] = roundTrip ? circle(start, (budget / 2) * 52 / 1.15) : route.line;
    map.setTrip(line, start, end);
    if (planIds.length) orderPlan();
    saveUrl();
    render();
    void loadTees();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), "error");
  }
}

function circle(c: Place, radiusMi: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    pts.push([c.lat + (radiusMi / 69) * Math.cos(a), c.lng + (radiusMi / (69 * Math.cos((c.lat * Math.PI) / 180))) * Math.sin(a)]);
  }
  return pts;
}

/** Looks up tees for the next batch of courses without them, closest to the drive first. */
async function loadTees(count = TEE_BATCH) {
  if (teesBusy || teesBlocked) return;
  const todo = candidates
    .filter((c) => c.tees === undefined)
    .sort((a, b) => a.reach.detour - b.reach.detour)
    .slice(0, count);
  if (!todo.length) return renderTeeStatus();
  teesBusy = true;
  renderTeeStatus();
  const queue = [...todo];
  let backoffs = 0;
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      try {
        const tees = await fetchTees(c.course.id);
        teeStore.set(c.course.id, tees);
        c.tees = tees;
        c.score = scoreFor(c.course, tees);
      } catch (err) {
        if (!(err instanceof RateLimited)) continue;
        if (err.daily || ++backoffs > 4) {
          teesBlocked = true;
          queue.length = 0;
        } else {
          queue.push(c);
          await new Promise((r) => setTimeout(r, 15_000));
        }
      }
    }
  };
  await Promise.all([worker(), worker()]);
  teesBusy = false;
  render();
}

async function lookupOne(id: string, button: HTMLElement) {
  const c = byId(id);
  if (!c) return;
  button.textContent = "Looking up…";
  try {
    c.tees = await fetchTees(id);
    teeStore.set(id, c.tees);
    c.score = scoreFor(c.course, c.tees);
    render();
  } catch (err) {
    button.textContent = err instanceof RateLimited ? "Lookup limit reached, try later" : "Lookup failed, try again";
  }
}

function renderTeeStatus() {
  const missing = candidates.filter((c) => c.tees === undefined).length;
  const scored = candidates.filter((c) => c.score).length;
  if (teesBusy) {
    teeStatus.innerHTML = `Looking up tees… ${fmt(scored)} of ${fmt(candidates.length)} scored so far.`;
  } else if (teesBlocked && missing) {
    teeStatus.innerHTML = `${fmt(scored)} scored. OpenGolfAPI's lookup limit ran out, so ${fmt(missing)} courses stay listed without tees for now. <button type="button" class="link" id="retry-tees">Try again</button>`;
    $("retry-tees").addEventListener("click", () => {
      teesBlocked = false;
      void loadTees();
    });
  } else if (missing) {
    teeStatus.innerHTML = `${fmt(scored)} scored, ${fmt(missing)} not looked up yet. <button type="button" class="link" id="load-tees">Look up ${Math.min(TEE_BATCH, missing)} more</button> (closest to your drive first).`;
    $("load-tees").addEventListener("click", () => void loadTees());
  } else {
    teeStatus.textContent = `${fmt(scored)} of ${fmt(candidates.length)} have tee data.`;
  }
}

function sorted(): Candidate[] {
  const key = sortEl.value;
  const list = unscoredEl.checked ? candidates : candidates.filter((c) => c.score);
  const missingLast = (a: Candidate, b: Candidate) => Number(!a.score) - Number(!b.score);
  return [...list].sort((a, b) => {
    if (key === "detour") return a.reach.detour - b.reach.detour;
    const m = missingLast(a, b);
    if (m || !a.score || !b.score) return m || a.reach.detour - b.reach.detour;
    if (key === "yards") return a.score.shortest18 - b.score.shortest18 || b.score.total - a.score.total;
    return b.score.total - a.score.total || a.reach.detour - b.reach.detour;
  });
}

function slopeText(t: Tee): string {
  const parts = [t.slopeM, t.slopeF].filter((v): v is number => v != null);
  if (!parts.length) return "no slope";
  return `slope ${[...new Set(parts)].join("/")}`;
}

function driveText(c: Candidate): string {
  if (!trip) return "";
  return trip.roundTrip ? `${hrs(c.reach.fromStart)} from start` : `+${hrs(Math.max(0, c.reach.detour))} off the direct drive`;
}

function courseRow(c: Candidate): string {
  const { course, score } = c;
  const planned = planIds.includes(course.id);
  const tags = [
    typeLabel(course.type),
    course.holes ? `${course.holes} holes` : null,
    course.par ? `par ${course.par}` : null,
  ].filter(Boolean);
  const flags = [
    isPar3Course(course) ? "Par 3" : null,
    course.holes && course.holes < 18 ? `${course.holes}-hole` : null,
  ].filter(Boolean);
  const facts = score
    ? `<dl class="facts">
        <div><dt>Shortest tee</dt><dd><b>${fmt(score.shortest.yards)}</b> yds <span>${esc(score.shortest.name)} · ${slopeText(score.shortest)}</span></dd></div>
        <div><dt>Next tee back</dt><dd>${score.next ? `<b>${fmt(score.next.yards)}</b> yds <span>${esc(score.next.name)} · ${slopeText(score.next)}</span>` : "<span>None</span>"}</dd></div>
        <div><dt>Driving</dt><dd>${driveText(c)}</dd></div>
      </dl>
      <details>
        <summary>All ${c.tees!.length} tees and the score</summary>
        <p class="breakdown">${Math.round(score.yardPts)} of 60 for length${course.holes && course.holes < 18 ? " (doubled to 18 holes)" : ""}, ${Math.round(score.slopePts)} of 25 for slope${score.slope == null ? " (unknown, half credit)" : ""}, ${score.stepPts} of 15 for ${score.stepUps} tee${score.stepUps === 1 ? "" : "s"} to step back to under 4,500.</p>
        <table class="tees"><thead><tr><th scope="col">Tee</th><th scope="col">Yards</th><th scope="col">Slope</th></tr></thead><tbody>
          ${c.tees!.map((t) => `<tr><td>${esc(t.name)}</td><td>${fmt(t.yards)}</td><td>${teeSlope(t) == null ? "–" : slopeText(t).replace("slope ", "")}</td></tr>`).join("")}
        </tbody></table>
      </details>`
    : `<dl class="facts"><div><dt>Tees</dt><dd><span>${c.tees ? "OpenGolfAPI has no tee data" : `Not looked up yet · <button type="button" class="link" data-lookup="${course.id}">Look up tees</button>`}</span></dd></div><div><dt>Driving</dt><dd>${driveText(c)}</dd></div></dl>`;
  return `<li class="course${planned ? " planned" : ""}" data-id="${course.id}">
    <div class="row-head">
      <span class="score${score ? "" : " none"}" title="Beginner score out of 100">${score ? score.total : "–"}</span>
      <div class="title">
        <h3>${esc(course.name)}</h3>
        <p>${esc([course.city, course.state].filter(Boolean).join(", "))} · ${tags.join(" · ")}${flags.map((f) => ` <span class="tag">${f}</span>`).join("")}</p>
      </div>
      <button type="button" class="toggle ${planned ? "ghost" : "primary"} small" data-toggle="${course.id}" aria-pressed="${planned}">${planned ? "Remove" : "Add"}</button>
    </div>
    ${facts}
    ${extrasStore.has(course.id) ? `<p class="extras">${esc(extrasStore.get(course.id)!)}</p>` : ""}
    <p class="links"><a href="${golfNowUrl(course)}" target="_blank" rel="noopener">Tee times on GolfNow</a>${course.website ? ` · <a href="${esc(course.website)}" target="_blank" rel="noopener">Course site</a>` : ""} · <a href="${photosUrl(course)}" target="_blank" rel="noopener">Photos</a> · <button type="button" class="link" data-focus="${course.id}">Show on map</button></p>
  </li>`;
}

function renderList() {
  const list = sorted();
  listEl.innerHTML = list.length
    ? list.slice(0, shown).map(courseRow).join("")
    : `<li class="empty">${trip ? "No courses fit. Try more days or more driving hours." : "Put in a trip to see courses."}</li>`;
  moreBtn.hidden = list.length <= shown;
  moreBtn.textContent = `Show ${Math.min(PAGE, list.length - shown)} more of ${fmt(list.length - shown)}`;
}

function stopsFor(ids: string[]): Stop[] {
  return ids.flatMap((id) => {
    const c = byId(id);
    return c ? [{ id, lat: c.course.lat, lng: c.course.lng, score: c.score?.total ?? 0 }] : [];
  });
}

function orderPlan() {
  if (!trip) return;
  planIds = orderStops(trip.start, trip.end, stopsFor(planIds)).map((s) => s.id);
}

function currentLayout(): { layout: Layout; real: boolean } | null {
  if (!trip) return null;
  const stops = stopsFor(planIds);
  const key = planKey();
  const real = realLegs?.key === key;
  return { layout: layoutDays(trip.start, trip.end, stops, trip.rules, real ? realLegs!.legs : undefined), real };
}

function planKey() {
  return trip ? `${trip.start.lat},${trip.start.lng};${planIds.join(";")};${trip.end.lat},${trip.end.lng}` : "";
}

let legTimer = 0;
function refreshLegs() {
  clearTimeout(legTimer);
  if (!trip || !planIds.length || planIds.length > 23) return;
  const key = planKey();
  if (realLegs?.key === key) return;
  legTimer = window.setTimeout(async () => {
    if (!trip) return;
    try {
      const r = await drivingRoute([trip.start, ...stopsFor(planIds), trip.end]);
      if (key === planKey()) {
        realLegs = { key, legs: r.legs };
        renderPlan();
      }
    } catch {
      // Estimates stay in place when routing fails.
    }
  }, 500);
}

function renderPlan() {
  const cur = currentLayout();
  if (!trip || !cur) {
    planEl.innerHTML = `<p class="hint">Add courses from the list, or let it pick.</p>`;
    return;
  }
  const { layout, real } = cur;
  const { rules } = trip;
  const rounds = planIds.length;
  const head = rounds
    ? `<p class="plan-sum">${rounds} round${rounds === 1 ? "" : "s"} over ${layout.days.length} day${layout.days.length === 1 ? "" : "s"}, ${hrs(layout.totalDrive)} of driving <span>(${real ? "OSRM drive times" : "estimated, checking routes…"})</span></p>`
    : `<p class="hint">Add courses from the list or the map, or tap <b>Pick for me</b> to fill ${rules.days * rules.roundsPerDay} rounds with the best beginner scores that fit your driving.</p>`;
  const warn = layout.overDays
    ? `<p class="warn">This needs ${layout.days.length} days; you have ${rules.days}. Drop a course or add days.</p>`
    : "";
  const days = rounds
    ? `<ol class="days">${layout.days
        .map((d, i) => {
          const over = d.drive > rules.hoursPerDay + 0.05;
          const golf = d.stops
            .map((s) => {
              const c = byId(s.id)!;
              return `<li><span class="score small${c.score ? "" : " none"}">${c.score?.total ?? "–"}</span><span class="stop-name">${esc(c.course.name)}<small>${esc(c.course.city)}, ${c.course.state}${c.score ? ` · ${fmt(c.score.shortest.yards)} yds` : ""}</small></span><button type="button" class="x" data-toggle="${s.id}" aria-label="Remove ${esc(c.course.name)}">×</button></li>`;
            })
            .join("");
          return `<li class="day${i >= rules.days ? " extra" : ""}"><h3>Day ${i + 1} <span class="${over ? "over" : ""}">${hrs(d.drive)} driving</span></h3>${golf ? `<ul>${golf}</ul>` : `<p class="hint">Driving only</p>`}</li>`;
        })
        .join("")}</ol>`
    : "";
  const why = picked.length
    ? `<details class="why"><summary>Why not the next best?</summary><ul>${picked
        .map(({ stop, swap }) => {
          const c = byId(stop.id)!;
          const name = `<b>${esc(c.course.name)}</b> (${stop.score})`;
          if (!swap) return `<li>${name}: doesn't fit your days and driving hours in place of any pick.</li>`;
          const r = byId(swap.replaces.id)!;
          return `<li>${name}: swapping it for ${esc(r.course.name)} adds ${hrs(Math.max(0, swap.driveDelta))} of driving and the plan scores ${Math.abs(Math.round(swap.valueDelta))} ${swap.valueDelta < 0 ? "lower" : "higher"} (each hour of driving costs 2 points).</li>`;
        })
        .join("")}</ul></details>`
    : "";
  planEl.innerHTML = head + warn + days + why;
}

function renderMap() {
  if (!trip) return;
  const set = new Set(planIds);
  map.setCourses(
    candidates.map((c) => ({ id: c.course.id, name: c.course.name, lat: c.course.lat, lng: c.course.lng, score: c.score?.total ?? null, planned: set.has(c.course.id) })),
    [trip.start, ...stopsFor(planIds), trip.end],
  );
}

function render() {
  renderTeeStatus();
  renderList();
  renderPlan();
  renderMap();
  refreshLegs();
}

function togglePlan(id: string) {
  planIds = planIds.includes(id) ? planIds.filter((p) => p !== id) : [...planIds, id];
  picked = [];
  orderPlan();
  saveUrl();
  render();
}

function pickForMe() {
  if (!trip) return;
  const pool = candidates
    .filter((c) => c.score)
    .sort((a, b) => b.score!.total - a.score!.total)
    .slice(0, 150)
    .map((c) => ({ id: c.course.id, lat: c.course.lat, lng: c.course.lng, score: c.score!.total }));
  if (!pool.length) {
    setStatus("No scored courses yet. Look up tees first.", "error");
    return;
  }
  const plan = autoPlan(trip.start, trip.end, pool, trip.rules);
  planIds = plan.map((s) => s.id);
  const ids = new Set(planIds);
  picked = whyNot(trip.start, trip.end, plan, trip.rules, pool.filter((s) => !ids.has(s.id)).slice(0, 5));
  saveUrl();
  render();
  $("plan").scrollIntoView({ behavior: "smooth", block: "start" });
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  teesBlocked = false;
  void search(planIds);
});
roundTripEl.addEventListener("change", syncRoundTrip);
$("from").addEventListener("input", () => roundTripEl.checked && syncRoundTrip());
document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b) =>
  b.addEventListener("click", () => {
    fillForm(PRESETS[b.dataset.preset as keyof typeof PRESETS]);
    planIds = [];
    void search();
  }),
);
document.addEventListener("click", (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>("[data-toggle], [data-focus], [data-lookup]");
  if (!t) return;
  if (t.dataset.lookup) void lookupOne(t.dataset.lookup, t);
  else if (t.dataset.toggle) togglePlan(t.dataset.toggle);
  else if (t.dataset.focus) {
    const c = byId(t.dataset.focus);
    if (c) {
      map.focus(c.course);
      $("map").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
});
sortEl.addEventListener("change", () => {
  shown = PAGE;
  renderList();
});
unscoredEl.addEventListener("change", renderList);
moreBtn.addEventListener("click", () => {
  shown += PAGE;
  renderList();
});
$("auto").addEventListener("click", pickForMe);
$("clear").addEventListener("click", () => {
  planIds = [];
  picked = [];
  saveUrl();
  render();
});

const q = new URLSearchParams(location.search);
if (q.has("from")) {
  fillForm({
    from: q.get("from")!,
    to: q.get("to") ?? q.get("from")!,
    roundtrip: q.get("roundtrip") === "1",
    days: Number(q.get("days")) || undefined,
    rounds: Number(q.get("rounds")) || undefined,
    hours: Number(q.get("hours")) || undefined,
  });
}
setStatus("Loading courses…");
renderPlan();
loadData()
  .then(() => search(q.get("plan")?.split(",").filter(Boolean) ?? []))
  .catch(() => setStatus("Couldn't load the course list. Reload to try again.", "error"));
