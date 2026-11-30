// Builds public/data/courses.json from the OpenGolfAPI bulk download (ODbL).
// Usage: node scripts/build-courses.ts [path/to/opengolfapi-us.ndjson.gz]
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { COURSE_FIELDS, isExcludedType, toRow, type Course, type CourseFile } from "../src/courses.ts";

const SOURCE = "https://github.com/opengolfapi/data/raw/main/opengolfapi-us.ndjson.gz";

async function load(): Promise<string> {
  const local = process.argv[2];
  if (local) return gunzipSync(readFileSync(local)).toString("utf8");
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  return gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8");
}

interface Feature {
  geometry: { coordinates: [number, number] };
  properties: Record<string, unknown>;
}

const text = await load();
const courses: Course[] = [];
let excluded = 0;
for (const line of text.split("\n")) {
  if (!line.trim()) continue;
  const f = JSON.parse(line) as Feature;
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  const type = String(p.type ?? "");
  if (isExcludedType(type)) {
    excluded++;
    continue;
  }
  const num = (v: unknown) => (typeof v === "number" && v > 0 ? v : null);
  courses.push({
    id: String(p.id),
    name: String(p.name ?? "Unnamed course"),
    city: String(p.city ?? ""),
    state: String(p.state ?? ""),
    lat: Math.round(lat * 1e5) / 1e5,
    lng: Math.round(lng * 1e5) / 1e5,
    type,
    holes: num(p.holes),
    par: num(p.par),
    website: String(p.website ?? ""),
  });
}
courses.sort((a, b) => a.id.localeCompare(b.id));
const file: CourseFile = {
  source: SOURCE,
  attribution: "© OpenStreetMap contributors (ODbL 1.0) via OpenGolfAPI — https://opengolfapi.org/attribution",
  generated: new Date().toISOString().slice(0, 10),
  excluded,
  fields: COURSE_FIELDS,
  rows: courses.map(toRow),
};
writeFileSync(new URL("../public/data/courses.json", import.meta.url), JSON.stringify(file));
console.log(`Wrote ${courses.length} courses (dropped ${excluded} labeled private or military).`);
