import "./style.css";
import { load, tally, within, metroVariety, type Dataset, type FinderFile, type Store } from "./data.ts";
import { DragonMap } from "./map.ts";
import { FAMILY_LABEL, type Family, type Product } from "./products.ts";
import type { Point } from "./geo.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (x: number) => x.toLocaleString("en-US");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
const fmtMiles = (m: number) => (m < 10 ? m.toFixed(1) : Math.round(m).toString());
const short = (p: Product) => (p.family === "dm" && !p.original ? `DM ${p.label}` : p.label);

interface Near extends Point {
  label: string;
  radius: number;
}

let data: Dataset;
let map: DragonMap;
let product: string | null = null;
let near: Near | null = null;

const dmCount = (s: Store) => s.products.filter((p) => p.family === "dm").length;

function popup(s: Store): string {
  const groups = (["dm", "beer", "spirits"] as Family[])
    .map((f) => [f, s.products.filter((p) => p.family === f)] as const)
    .filter(([, list]) => list.length);
  return `<div class="pop"><strong>${esc(s.name)}</strong>
    <span class="pop-where">${esc(s.address)}, ${esc(s.city)}, ${esc(s.state)} · ${s.onPremise ? "bar or restaurant" : "store"}</span>
    ${groups.map(([f, list]) => `<span class="pop-fam">${FAMILY_LABEL[f]}</span><ul>${list.map((p) => `<li${p.code === product ? ' class="on"' : ""}>${esc(p.label)}</li>`).join("")}</ul>`).join("")}
    <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.address} ${s.city} ${s.state}`)}" target="_blank" rel="noopener">Directions</a></div>`;
}

function inScope(): Store[] {
  return near ? within(data.stores, near, near.radius) : data.stores;
}

function render() {
  const scope = inScope();
  const lit = product ? new Set(scope.filter((s) => s.products.some((p) => p.code === product)).map((s) => s.id)) : near ? new Set(scope.map((s) => s.id)) : null;
  map.setStores(data.stores, lit, product ? () => 2 : dmCount);
  const sel = product ? data.products.find((p) => p.code === product) : null;
  $("map-key").textContent = sel
    ? `Showing places that carry ${sel.label}${near ? ` within ${near.radius} mi` : ""}`
    : "Bigger, darker dots carry more Dragon's Milk beers";
  renderProducts(scope);
  renderNear(scope);
  $("clear-product").hidden = !product;
  writeUrl();
}

function renderProducts(scope: Store[]) {
  const t = tally(scope, data.products, near ?? undefined);
  const states = new Set(scope.map((s) => s.state));
  $("what-sum").textContent = near
    ? `Everything on shelves within ${near.radius} mi. Tap one to light up where it is.`
    : `${plural(scope.length, "place")} in ${plural(states.size, "state")} carry something. Tap a beer to light up where it is.`;
  $("products").innerHTML = (["dm", "beer", "spirits"] as Family[])
    .map((f) => {
      const rows = t.filter((r) => r.product.family === f);
      if (!rows.length) return "";
      const max = Math.max(...rows.map((r) => r.stores));
      return `<h3 class="fam">${FAMILY_LABEL[f]}</h3><ul class="plist">${rows
        .map(
          (r) => `<li><button type="button" class="prow${r.product.code === product ? " on" : ""}" data-code="${esc(r.product.code)}" aria-pressed="${r.product.code === product}">
            <span class="pname">${esc(r.product.label)}</span>
            <span class="pcount">${n(r.stores)}<span class="unit"> · ${r.states.length} st</span></span>
            <span class="bar" style="--w:${Math.max(2, (r.stores / max) * 100).toFixed(1)}%"></span>
          </button></li>`,
        )
        .join("")}</ul>`;
    })
    .join("");
}

function renderNear(scope: Store[]) {
  const panel = $("near-panel");
  panel.hidden = !near;
  if (!near) return;
  $("near-title").textContent = near.label;
  const t = tally(scope, data.products, near);
  const dm = t.filter((r) => r.product.family === "dm");
  const allDm = data.products.filter((p) => p.family === "dm").length;
  const liquorOnly = scope.length > 0 && scope.every((s) => /liquor|wine|spirit|package/i.test(s.name));
  $("near-sum").innerHTML = scope.length
    ? `${plural(scope.length, "place")} within ${near.radius} mi. <strong>${dm.length} of ${allDm}</strong> Dragon's Milk beers turn up here${
        dm.length === 1 && dm[0]?.product.original ? ", and it's only the original" : ""
      }.${liquorOnly ? " All of them are liquor or wine shops." : ""}`
    : `Nothing within ${near.radius} mi. Try a wider radius.`;
  $("near-list").innerHTML = t
    .slice(0, 24)
    .map(
      (r) => `<li class="nrow"><span class="pname">${esc(short(r.product))}</span>
        <span class="nwhere">${r.nearest ? `${esc(r.nearest.store.name)}, ${esc(r.nearest.store.city)} · ${fmtMiles(r.nearest.miles)} mi` : ""}</span>
        <span class="pcount">${n(r.stores)}</span></li>`,
    )
    .join("");
}

function renderRank() {
  const all = metroVariety(data);
  const found = all.filter((m) => m.stores > 0);
  const max = Math.max(...found.map((m) => m.dragons));
  const row = (m: (typeof found)[number]) => `<li><button type="button" class="rrow" data-lat="${m.lat}" data-lng="${m.lng}" data-label="${esc(`${m.name}, ${m.state}`)}">
        <span class="pname">${esc(m.name)}, ${m.state}${m.onlyOriginal ? ' <span class="tag">original only</span>' : ""}</span>
        <span class="pcount">${m.dragons}<span class="unit"> · ${n(m.stores)}${m.capped ? "+" : ""} places</span></span>
        <span class="bar" style="--w:${((m.dragons / max) * 100).toFixed(1)}%"></span>
      </button></li>`;
  const TOP = 12;
  $("rank").innerHTML = found.slice(0, TOP).map(row).join("");
  $("rank-more").innerHTML = found.slice(TOP).map(row).join("");
  ($("rank-more") as HTMLOListElement).start = TOP + 1;
  $("rank-more-label").textContent = `The other ${found.length - TOP} cities`;
  ($("rank-all") as HTMLDetailsElement).hidden = found.length <= TOP;
  const dry = all.filter((m) => m.stores === 0);
  $("dry").textContent = dry.length ? dry.map((m) => `${m.name}, ${m.state}`).join(" · ") : "None.";
}

function status(msg: string) {
  $("status").textContent = msg;
}

async function geocode(q: string): Promise<Point & { label: string }> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Place lookup failed (${res.status})`);
  const [hit] = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!hit) throw new Error(`Couldn't find "${q}". Try a city and state.`);
  return { lat: Number(hit.lat), lng: Number(hit.lon), label: q };
}

function setNear(p: Point & { label: string }) {
  near = { ...p, radius: Number(($("radius") as HTMLSelectElement).value) };
  map.focus(near, near.radius);
  status("");
  render();
}

async function lookUp(q: string) {
  ($("place") as HTMLInputElement).value = q;
  status(`Looking up ${q}…`);
  try {
    setNear(await geocode(q));
  } catch (e) {
    status((e as Error).message);
  }
}

function writeUrl() {
  const u = new URLSearchParams();
  if (near) {
    u.set("near", near.label);
    u.set("at", `${near.lat.toFixed(4)},${near.lng.toFixed(4)}`);
    u.set("r", String(near.radius));
  }
  if (product) u.set("p", product);
  const qs = u.toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
}

function readUrl() {
  const u = new URLSearchParams(location.search);
  const p = u.get("p");
  if (p && data.products.some((x) => x.code === p)) product = p;
  const at = u.get("at")?.split(",").map(Number);
  const r = u.get("r");
  if (r && ["10", "25", "50"].includes(r)) ($("radius") as HTMLSelectElement).value = r;
  const label = u.get("near");
  if (label && at?.length === 2 && at.every(Number.isFinite)) {
    ($("place") as HTMLInputElement).value = label;
    setNear({ lat: at[0]!, lng: at[1]!, label });
  } else if (label) void lookUp(label);
}

function wire() {
  $("near").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = ($("place") as HTMLInputElement).value.trim();
    if (q) void lookUp(q);
  });
  document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b) => b.addEventListener("click", () => void lookUp(b.dataset.preset!)));
  $("locate").addEventListener("click", () => {
    if (!navigator.geolocation) return status("This browser can't share its location.");
    status("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => setNear({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "Near you" }),
      () => status("Location was blocked. Type a city instead."),
      { timeout: 10000 },
    );
  });
  $("radius").addEventListener("change", () => near && setNear(near));
  $("clear-near").addEventListener("click", () => {
    near = null;
    map.clearFocus();
    render();
  });
  $("clear-product").addEventListener("click", () => {
    product = null;
    render();
  });
  $("products").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".prow");
    if (!b) return;
    product = product === b.dataset.code ? null : b.dataset.code!;
    render();
  });
  $("rank-panel").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".rrow");
    if (!b) return;
    ($("place") as HTMLInputElement).value = b.dataset.label!;
    setNear({ lat: Number(b.dataset.lat), lng: Number(b.dataset.lng), label: b.dataset.label! });
    $("near-panel").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  $("share").addEventListener("click", async () => {
    const url = location.href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "Here Be Dragons", url });
      else {
        await navigator.clipboard.writeText(url);
        $("share").textContent = "Copied";
        setTimeout(() => ($("share").textContent = "Copy link"), 1600);
      }
    } catch {
      /* share sheet dismissed */
    }
  });
  map.onZoom(render);
  addEventListener("resize", () => map.resize());
}

async function start() {
  status("Loading the map…");
  const file = (await (await fetch("/data/finder.json")).json()) as FinderFile;
  data = load(file);
  map = new DragonMap($("map"), popup);
  const when = new Date(data.fetchedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  $("source").innerHTML = `Data: New Holland Brewing's own <a href="https://newhollandbrew.com/find-our-products">store finder</a> (VIP distributor sales), swept ${when} within ${data.radiusMiles} mi of ${data.metros.length} cities, up to ${data.maxPerMetro} nearest places each. Rural areas between cities aren't covered.`;
  status("");
  wire();
  renderRank();
  readUrl();
  if (!near) render();
}

start().catch((e) => status(`Couldn't load the data: ${(e as Error).message}`));
