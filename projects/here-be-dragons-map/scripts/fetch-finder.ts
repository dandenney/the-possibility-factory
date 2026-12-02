// Sweeps New Holland's public store finder (VIP / vtinfo, custID=NHB) around each metro in metros.ts and writes
// public/data/finder.json. Resumable: raw per-metro results are cached in .cache/. Throttled to ~1 request/second.
// Run: pnpm data:finder   (--fresh ignores the cache; --offline writes finder.json from whatever is cached)
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { METROS } from "./metros.ts";
import { parseResults, parseOptions, type RawStore } from "../src/parse.ts";

const BASE = "https://finder.vtinfo.com/finder/web/v2/iframe";
const UA = "here-be-dragons-map/0.1 (personal map of New Holland availability; contact via github.com/dandenney)";
const RADIUS = 50;
const MAX_PAGES = 6;
const CACHE = new URL("../.cache/", import.meta.url);

if (process.argv.includes("--fresh") && existsSync(CACHE)) rmSync(CACHE, { recursive: true });
mkdirSync(CACHE, { recursive: true });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let cookie = "";
let token = "";

async function session(attempt = 0): Promise<void> {
  const res = await fetch(`${BASE}?custID=NHB&theme=bs-flatly&themeVersion=3`, { headers: { "User-Agent": UA } });
  const html = await res.text();
  const m = html.match(/CSRFToken = "([^"]*)"/);
  if (!res.ok || !m?.[1]) {
    // The finder allows a fixed number of searches per hour; wait it out rather than push.
    const limited = html.includes("hourly allowed usage limit");
    if (attempt >= (limited ? 16 : 8)) throw new Error(`No CSRF token on finder page (HTTP ${res.status})`);
    console.log(`  ${limited ? "hourly limit reached" : `finder page HTTP ${res.status}`}, backing off`);
    await sleep(limited ? 10 * 60_000 : 60_000 * (attempt + 1));
    return session(attempt + 1);
  }
  cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  token = m[1].replace(/\\\//g, "/");
}

async function post(path: string, fields: Record<string, string>, attempt = 0): Promise<string> {
  await sleep(2500);
  const body = new URLSearchParams({ custID: "NHB", theme: "bs-flatly", themeVersion: "3", CSRFToken: token, ...fields });
  const res = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "User-Agent": UA, Cookie: cookie, Referer: `${BASE}?custID=NHB`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const text = await res.text();
  if (text.includes("hourly allowed usage limit")) {
    await session();
    return post(path, fields, attempt);
  }
  if (!res.ok || text.includes("Invalid token")) {
    if (attempt >= 6) throw new Error(`${path} failed: HTTP ${res.status}`);
    await sleep(res.status === 429 ? 60_000 * (attempt + 1) : 5000 * (attempt + 1));
    await session();
    return post(path, fields, attempt + 1);
  }
  return text;
}

function search(name: string, lat: number, lng: number, page: number) {
  return post("search", {
    action: "results", d: name, lat: String(lat), long: String(lng), m: String(RADIUS),
    brand: "", searchCategory4: "", storeType: "",
    onPremDescription: "restaurants & taverns", offPremDescription: "stores",
    ...(page > 1 ? { page: String(page) } : {}),
  });
}

async function brandsFor(category: string) {
  const html = await post("filterMenu", {
    source: "BFCAT4", target: "BFBRCD", value: category, searchCategory4: category, targetDefaultOption: "Any", storeType: "",
  });
  return parseOptions(html);
}

const OFFLINE = process.argv.includes("--offline");
const CATEGORIES = new URL("_categories.json", CACHE);
let beer: string[] = [];
let spirits: string[] = [];
if (OFFLINE) {
  if (existsSync(CATEGORIES)) ({ beer, spirits } = JSON.parse(readFileSync(CATEGORIES, "utf8")));
} else {
  await session();
  spirits = await brandsFor("SPIRITS");
  beer = await brandsFor("BEER");
  writeFileSync(CATEGORIES, JSON.stringify({ beer, spirits }));
}
console.log(`${beer.length} beer codes, ${spirits.length} spirits codes`);

interface MetroOut { name: string; state: string; lat: number; lng: number; found: number; capped: boolean }
const metros: MetroOut[] = [];
const stores = new Map<string, RawStore>();

for (const [i, [name, state, lat, lng]] of METROS.entries()) {
  const file = new URL(`${state}-${name.replace(/\W+/g, "-")}.json`, CACHE);
  let rows: RawStore[];
  let capped = false;
  if (existsSync(file)) {
    ({ rows, capped } = JSON.parse(readFileSync(file, "utf8")));
  } else if (OFFLINE) {
    continue;
  } else {
    rows = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      let html = await search(`${name}, ${state}`, lat, lng, page);
      // An empty first page is usually a throttled response, so confirm it once on a fresh session.
      if (page === 1 && !parseResults(html).stores.length) {
        await sleep(30_000);
        await session();
        html = await search(`${name}, ${state}`, lat, lng, page);
      }
      const { stores: got, more } = parseResults(html);
      rows.push(...got);
      if (!more) break;
      if (page === MAX_PAGES) capped = true;
    }
    writeFileSync(file, JSON.stringify({ rows, capped }));
  }
  for (const r of rows) {
    const key = `${r.name}|${r.address}|${r.city}|${r.state}`;
    const prev = stores.get(key);
    if (prev) prev.products = [...new Set([...prev.products, ...r.products])];
    else stores.set(key, r);
  }
  metros.push({ name, state, lat, lng, found: rows.length, capped });
  console.log(`[${i + 1}/${METROS.length}] ${name}, ${state}: ${rows.length}${capped ? "+" : ""}`);
}

const out = {
  fetchedAt: new Date().toISOString(),
  source: "New Holland Brewing store finder (VIP / finder.vtinfo.com, custID=NHB), searched 50 mi around each metro",
  radiusMiles: RADIUS,
  maxPerMetro: MAX_PAGES * 50,
  categories: { beer, spirits },
  metros,
  stores: [...stores.values()].map((s) => [s.name, s.address, s.city, s.state, s.lat, s.lng, s.onPremise ? 1 : 0, s.products]),
};
writeFileSync(new URL("../public/data/finder.json", import.meta.url), JSON.stringify(out));
console.log(`${stores.size} unique stores written`);
