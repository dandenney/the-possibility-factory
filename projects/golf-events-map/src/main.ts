import "./style.css";
import {
  buildSideBySideUrl,
  countByCategory,
  filterEvents,
  formatDateRange,
  formatLocation,
  groupByMonth,
  type EventWithDistance,
} from "./events.ts";
import { formatDriveTime, NASHVILLE, type Point } from "./geo.ts";
import { EventsMap } from "./map.ts";
import { CATEGORY_SHORT, type EventCategory, type EventsDataset } from "./types.ts";

interface State {
  origin: Point;
  originName: string;
  maxHours: number;
  category: EventCategory | "all";
  includeVirtual: boolean;
}

const CATS: (EventCategory | "all")[] = ["all", "pat", "education", "section", "tour"];

const state: State = {
  origin: { ...NASHVILLE },
  originName: "Nashville, TN",
  maxHours: 3,
  category: "all",
  includeVirtual: false,
};

let dataset: EventsDataset | null = null;
let map: EventsMap | null = null;

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

function readParams(): void {
  const p = new URLSearchParams(window.location.search);
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lng"));
  const name = p.get("from");
  if (Number.isFinite(lat) && Number.isFinite(lng) && p.has("lat") && p.has("lng")) {
    state.origin = { lat, lng };
    state.originName = name || `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
  }
  const hrs = Number(p.get("hours"));
  if ([1.5, 2, 3, 4, 6].includes(hrs)) state.maxHours = hrs;
  const cat = p.get("cat") as EventCategory | "all" | null;
  if (cat && CATS.includes(cat)) state.category = cat;
  if (p.get("online") === "1") state.includeVirtual = true;
}

function syncControls(): void {
  ($("place") as HTMLInputElement).value = state.originName;
  ($("hours") as HTMLSelectElement).value = String(state.maxHours);
  ($("virtual") as HTMLInputElement).checked = state.includeVirtual;
}

function buildShareUrl(): string {
  const u = new URL(window.location.href);
  u.search = "";
  u.searchParams.set("from", state.originName);
  u.searchParams.set("lat", state.origin.lat.toFixed(4));
  u.searchParams.set("lng", state.origin.lng.toFixed(4));
  u.searchParams.set("hours", String(state.maxHours));
  if (state.category !== "all") u.searchParams.set("cat", state.category);
  if (state.includeVirtual) u.searchParams.set("online", "1");
  return u.toString();
}

function renderCategories(counts: Record<EventCategory | "all", number>): void {
  const container = $("cats");
  container.replaceChildren();
  for (const key of CATS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cat-pill";
    btn.setAttribute("aria-pressed", String(state.category === key));
    const label = key === "all" ? "All" : CATEGORY_SHORT[key];
    btn.innerHTML = `${label} <span class="count">${counts[key]}</span>`;
    btn.addEventListener("click", () => {
      state.category = key;
      render();
    });
    container.appendChild(btn);
  }
}

function createEventCard(ev: EventWithDistance): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "card";

  const meta = document.createElement("div");
  meta.className = "card-meta";

  const badge = document.createElement("span");
  badge.className = `badge badge-${ev.category}`;
  badge.innerHTML = `<i class="dot dot-${ev.category}"></i>${CATEGORY_SHORT[ev.category]}`;

  const drive = document.createElement("span");
  drive.className = "drive-pill";
  drive.textContent = ev.virtual
    ? "Online"
    : ev.driveHours != null
      ? `${formatDriveTime(ev.driveHours)} · ${ev.miles} mi`
      : "";

  meta.append(badge, drive);

  const title = document.createElement("h3");
  title.textContent = ev.title;

  const date = document.createElement("p");
  date.className = "card-date";
  date.textContent = formatDateRange(ev.startDate, ev.endDate);

  const loc = document.createElement("p");
  loc.className = "card-loc";
  loc.textContent = formatLocation(ev);

  li.append(meta, title, date, loc);

  const extraBits: string[] = [ev.source];
  if (ev.registrationDeadline) extraBits.push(`Reg closes ${ev.registrationDeadline}`);
  if (typeof ev.openSpots === "number") {
    extraBits.push(`${ev.openSpots} spot${ev.openSpots === 1 ? "" : "s"} open`);
  }
  const extra = document.createElement("p");
  extra.className = "card-extra";
  extra.textContent = extraBits.join(" · ");
  li.append(extra);

  const actions = document.createElement("div");
  actions.className = "card-actions";

  const sbs = document.createElement("a");
  sbs.className = "btn-sbs";
  sbs.href = buildSideBySideUrl(ev);
  sbs.target = "_blank";
  sbs.rel = "noopener";
  sbs.textContent = "+ Add to Side by Side";

  const ext = document.createElement("a");
  ext.className = "btn-ext";
  ext.href = ev.registerUrl || ev.url;
  ext.target = "_blank";
  ext.rel = "noopener";
  ext.textContent = ev.registerUrl ? "Register ↗" : "Details ↗";

  actions.append(sbs, ext);

  if (!ev.virtual && ev.lat != null && ev.lng != null) {
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "ghost";
    pin.textContent = "Show on map";
    pin.addEventListener("click", () => map?.focusEvent(ev.id));
    actions.append(pin);
  }

  li.append(actions);
  return li;
}

function render(): void {
  if (!dataset || !map) return;

  const opts = {
    origin: state.origin,
    maxHours: state.maxHours,
    category: state.category,
    includeVirtual: state.includeVirtual,
  };

  const counts = countByCategory(dataset.events, {
    origin: state.origin,
    maxHours: state.maxHours,
    includeVirtual: state.includeVirtual,
  });
  renderCategories(counts);

  const filtered = filterEvents(dataset.events, opts);
  map.render(state.origin, state.originName, state.maxHours, filtered);

  const inPersonCount = filtered.filter((e) => !e.virtual).length;
  const virtualCount = filtered.length - inPersonCount;
  const statusEl = $("status");
  statusEl.textContent =
    virtualCount > 0
      ? `${inPersonCount} within ${state.maxHours} hrs of ${state.originName} (+ ${virtualCount} online)`
      : `${inPersonCount} event${inPersonCount === 1 ? "" : "s"} within ${state.maxHours} hrs of ${state.originName}`;

  const listEl = $("events");
  listEl.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.innerHTML = `<p>No upcoming events match this filter within ${state.maxHours} hrs of ${state.originName}.</p>`;
    if (state.maxHours < 6) {
      const expand = document.createElement("button");
      expand.type = "button";
      expand.className = "primary";
      expand.textContent = `Expand to ${state.maxHours < 4 ? "4" : "6"} hours`;
      expand.addEventListener("click", () => {
        state.maxHours = state.maxHours < 4 ? 4 : 6;
        syncControls();
        render();
      });
      empty.appendChild(expand);
    }
    listEl.appendChild(empty);
    return;
  }

  for (const group of groupByMonth(filtered)) {
    const section = document.createElement("section");
    section.className = "month-group";

    const h2 = document.createElement("h2");
    h2.className = "month-title";
    h2.textContent = group.label;

    const ul = document.createElement("ul");
    ul.className = "event-list";
    for (const ev of group.events) {
      ul.appendChild(createEventCard(ev));
    }

    section.append(h2, ul);
    listEl.appendChild(section);
  }
}

async function geocodeInput(query: string): Promise<{ name: string; point: Point } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(
    query
  )}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const rows = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  const hit = rows[0];
  if (!hit) return null;
  const shortName = hit.display_name.split(",").slice(0, 2).join(",").trim();
  return { name: shortName || query, point: { lat: Number(hit.lat), lng: Number(hit.lon) } };
}

function wireEvents(): void {
  $("origin-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("place") as HTMLInputElement;
    const q = input.value.trim();
    if (!q) return;
    $("status").textContent = `Looking up "${q}"…`;
    const found = await geocodeInput(q);
    if (!found) {
      $("status").textContent = `Couldn't locate "${q}". Try a city and state.`;
      return;
    }
    state.origin = found.point;
    state.originName = found.name;
    syncControls();
    render();
  });

  document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.originName = btn.dataset.preset!;
      state.origin = { lat: Number(btn.dataset.lat), lng: Number(btn.dataset.lng) };
      syncControls();
      render();
    });
  });

  $("locate").addEventListener("click", () => {
    if (!navigator.geolocation) {
      $("status").textContent = "Location isn't available in this browser.";
      return;
    }
    $("status").textContent = "Finding your location…";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.origin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        state.originName = "Your location";
        syncControls();
        render();
      },
      () => {
        $("status").textContent = "Couldn't read location permission.";
      }
    );
  });

  $("hours").addEventListener("change", (e) => {
    state.maxHours = Number((e.target as HTMLSelectElement).value);
    render();
  });

  $("virtual").addEventListener("change", (e) => {
    state.includeVirtual = (e.target as HTMLInputElement).checked;
    render();
  });

  $("share").addEventListener("click", async () => {
    const btn = $("share");
    const url = buildShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = "Copy link"), 1500);
    } catch {
      window.history.replaceState(null, "", url);
      btn.textContent = "Updated URL";
      setTimeout(() => (btn.textContent = "Copy link"), 1500);
    }
  });
}

async function boot(): Promise<void> {
  readParams();
  syncControls();
  wireEvents();

  map = new EventsMap("map", state.origin);

  const res = await fetch("/data/events.json");
  if (!res.ok) {
    $("status").textContent = "Could not load events dataset.";
    return;
  }
  dataset = (await res.json()) as EventsDataset;

  const sweptDate = new Date(dataset.sweptAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const totalInFeed = dataset.events.length;
  const sourceSummary = dataset.sources.map((s) => `${s.name} (${s.count})`).join(" · ");
  $("source-line").textContent = `Last swept ${sweptDate} (${totalInFeed} upcoming events stored within ${dataset.maxSweepHours} hrs of Nashville + online PGA seminars): ${sourceSummary}.`;

  render();
}

boot();
