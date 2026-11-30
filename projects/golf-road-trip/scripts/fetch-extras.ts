// Pre-fetches the "worth a look" extras for every course in public/data/tees.json into
// public/data/extras.json: mapped water and bunker counts (OpenStreetMap via OpenGolfAPI
// features), star rating when OpenGolfAPI has one, and best months from climate normals.
// Climate is fetched once per half-degree cell (about 30 miles), since neighbors share it.
// Resumable: courses already in the file are skipped. Stops at the daily limit.
// Usage: OPENGOLFAPI_KEY=... node scripts/fetch-extras.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fromRow, type CourseFile } from "../src/courses.ts";
import { monthMask, packExtras, WATER_TYPES, type PackedExtras } from "../src/extras.ts";

const API = "https://api.opengolfapi.org/api/v1";
const coursesUrl = new URL("../public/data/courses.json", import.meta.url);
const teesUrl = new URL("../public/data/tees.json", import.meta.url);
const extrasUrl = new URL("../public/data/extras.json", import.meta.url);
const courses = new Map((JSON.parse(readFileSync(coursesUrl, "utf8")) as CourseFile).rows.map(fromRow).map((c) => [c.id, c]));
const tees = JSON.parse(readFileSync(teesUrl, "utf8")) as Record<string, unknown[]>;
const extras: Record<string, PackedExtras> = existsSync(extrasUrl) ? JSON.parse(readFileSync(extrasUrl, "utf8")) : {};

const ids = Object.keys(tees)
  .filter((id) => !(id in extras) && courses.has(id))
  .sort((a, b) => Number(!tees[a]!.length) - Number(!tees[b]!.length));
console.log(`${ids.length} courses need extras.`);

const headers: Record<string, string> = { "User-Agent": "golf-road-trip (the-possibility-factory)" };
if (process.env.OPENGOLFAPI_KEY) headers["X-API-Key"] = process.env.OPENGOLFAPI_KEY;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
class DailyLimit extends Error {}

async function send(path: string, tries = 3): Promise<Response> {
  try {
    return await fetch(`${API}${path}`, { headers });
  } catch (err) {
    if (tries <= 1) throw err;
    await sleep(10_000);
    return send(path, tries - 1);
  }
}

async function get<T>(path: string): Promise<T | null> {
  await sleep(1_000);
  let res = await send(path);
  for (let tries = 0; res.status === 429 && res.headers.get("x-ratelimit-remaining") !== "0" && tries < 5; tries++) {
    console.log(`Burst limit on ${path}, waiting 30s.`);
    await sleep(30_000);
    res = await send(path);
  }
  if (res.status === 429 || res.status === 402) throw new DailyLimit(`HTTP ${res.status}, resets ${res.headers.get("x-ratelimit-reset")}`);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

const climate = new Map<string, Promise<number | null>>();
const save = () => writeFileSync(extrasUrl, JSON.stringify(extras));
let done = 0;
let stopped: DailyLimit | null = null;

async function fetchOne(id: string) {
  const c = courses.get(id)!;
  const detail = await get<{ ratings?: { overall?: number; review_count?: number } | null }>(`/courses/${id}`);
  const feats = await get<{ features?: { feature_type: string; course_id?: string }[] }>(`/features?course=${id}`);
  const cell = `${Math.round(c.lat * 2) / 2},${Math.round(c.lng * 2) / 2}`;
  if (!climate.has(cell)) {
    climate.set(cell, get<{ best_months?: number[] }>(`/courses/${id}/climate`).then((r) => (r?.best_months ? monthMask(r.best_months) : null)));
  }
  const bestMonths = await climate.get(cell)!;
  const own = (feats?.features ?? []).filter((f) => !f.course_id || f.course_id === id);
  extras[id] = packExtras({
    water: own.length ? own.filter((f) => WATER_TYPES.has(f.feature_type)).length : null,
    bunkers: own.length ? own.filter((f) => f.feature_type === "bunker").length : null,
    rating: detail?.ratings?.overall ?? null,
    reviews: detail?.ratings?.review_count ?? null,
    bestMonths,
  });
  if (++done % 25 === 0) {
    save();
    console.log(`${done}/${ids.length}`);
  }
}

// A few lookups at a time: each one waits on the network far longer than the burst limit needs.
const queue = [...ids];
const worker = async () => {
  for (let id = queue.shift(); id && !stopped; id = queue.shift()) {
    try {
      await fetchOne(id);
    } catch (err) {
      if (!(err instanceof DailyLimit)) throw err;
      stopped = err;
    }
  }
};
await Promise.all([worker(), worker(), worker()]);
const limit = stopped as DailyLimit | null;
if (limit) console.log(`Hit the daily limit after ${done} (${limit.message}). Rerun later to resume.`);
save();
console.log(`Done: ${done} fetched, ${Object.keys(extras).length} courses in extras.json.`);
