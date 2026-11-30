// Pre-fetches tee sets from OpenGolfAPI into public/data/tees.json so the site rarely has to.
// Covers every course reachable on the seed trips below, closest to the route first. Resumable:
// courses already in the file are skipped. Stops at the daily limit; rerun tomorrow or set
// OPENGOLFAPI_KEY for a higher one.
// Usage: OPENGOLFAPI_KEY=... node scripts/fetch-tees.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fromRow, type CourseFile } from "../src/courses.ts";
import { isReachable, reach, type Point } from "../src/geo.ts";
import { normalizeTees, packTee, TEES_ENDPOINT, type ApiTee, type PackedTee } from "../src/tees.ts";

const NASHVILLE: Point = { lat: 36.1627, lng: -86.7816 };
const SEEDS: { from: Point; to: Point; days: number; hoursPerDay: number }[] = [
  { from: { lat: 27.7712, lng: -82.634 }, to: { lat: 36.6915, lng: -79.8725 }, days: 4, hoursPerDay: 5 },
  { from: NASHVILLE, to: NASHVILLE, days: 3, hoursPerDay: 4 },
];

const coursesUrl = new URL("../public/data/courses.json", import.meta.url);
const teesUrl = new URL("../public/data/tees.json", import.meta.url);
const courses = (JSON.parse(readFileSync(coursesUrl, "utf8")) as CourseFile).rows.map(fromRow);
const tees: Record<string, PackedTee[]> = existsSync(teesUrl) ? JSON.parse(readFileSync(teesUrl, "utf8")) : {};

const queue = new Map<string, number>();
for (const seed of SEEDS) {
  for (const c of courses) {
    const r = reach(seed.from, seed.to, c);
    if (!isReachable(r, seed.days, seed.hoursPerDay) || c.id in tees) continue;
    queue.set(c.id, Math.min(queue.get(c.id) ?? Infinity, r.detour));
  }
}
const ids = [...queue.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
console.log(`${ids.length} courses need tees.`);

const key = process.env.OPENGOLFAPI_KEY;
const headers: Record<string, string> = { "User-Agent": "golf-road-trip (the-possibility-factory)" };
if (key) headers["X-API-Key"] = key;
const save = () => writeFileSync(teesUrl, JSON.stringify(tees));
let done = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
for (const id of ids) {
  let res = await fetch(TEES_ENDPOINT(id), { headers });
  // A 429 with requests left today is the short burst limit: back off and retry.
  for (let tries = 0; res.status === 429 && res.headers.get("x-ratelimit-remaining") !== "0" && tries < 5; tries++) {
    await sleep(30_000);
    res = await fetch(TEES_ENDPOINT(id), { headers });
  }
  if (res.status === 429 || res.status === 402) {
    console.log(`Hit the daily limit (HTTP ${res.status}) after ${done}. Rerun after ${res.headers.get("x-ratelimit-reset")}.`);
    break;
  }
  if (res.status === 404) tees[id] = [];
  else if (!res.ok) {
    console.log(`HTTP ${res.status} for ${id}, skipping.`);
    continue;
  } else {
    const body = (await res.json()) as { tees?: ApiTee[] };
    tees[id] = normalizeTees(body.tees ?? []).map(packTee);
  }
  await sleep(1_000);
  if (++done % 25 === 0) {
    save();
    console.log(`${done}/${ids.length} (remaining today: ${res.headers.get("x-ratelimit-remaining")})`);
  }
}
save();
console.log(`Done: ${done} fetched, ${Object.keys(tees).length} courses in tees.json.`);
