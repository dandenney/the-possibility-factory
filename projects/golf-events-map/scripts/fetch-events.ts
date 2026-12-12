import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { estHours, NASHVILLE } from "../src/geo.ts";
import {
  parseEspnEvent,
  parsePgaHit,
  parseTennPgaPatHtml,
  parseTennPgaShowHtml,
  parseTribeEvent,
  type EspnEventPayload,
  type PgaAlgoliaHit,
  type TribeEvent,
} from "../src/parse.ts";
import type { EventsDataset, GolfEvent, SourceSummary } from "../src/types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CACHE_DIR = path.join(ROOT, ".cache");
const GEOCODE_CACHE = path.join(CACHE_DIR, "geocodes.json");
const OUT_FILE = path.join(ROOT, "public", "data", "events.json");

const UA = "golf-events-map/0.1 (https://golf-events-map.netlify.app; dandenney)";
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_SWEEP_HOURS = 6;
const NEARBY_STATES = new Set([
  "TN",
  "KY",
  "AL",
  "GA",
  "IN",
  "IL",
  "MO",
  "MS",
  "NC",
  "SC",
  "VA",
  "OH",
  "AR",
]);

type GeoCache = Record<string, { lat: number; lng: number } | null>;

async function loadGeoCache(): Promise<GeoCache> {
  try {
    return JSON.parse(await fs.readFile(GEOCODE_CACHE, "utf8")) as GeoCache;
  } catch {
    return {};
  }
}

async function saveGeoCache(cache: GeoCache): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(GEOCODE_CACHE, JSON.stringify(cache, null, 2));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function geocodePlace(
  query: string,
  cache: GeoCache
): Promise<{ lat: number; lng: number } | null> {
  const key = query.trim().toLowerCase();
  if (key in cache) return cache[key] ?? null;

  await sleep(1100); // Respect Nominatim 1 req/sec policy
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(
    query
  )}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) {
    console.warn(`Nominatim ${res.status} for "${query}"`);
    return null;
  }
  const rows = (await res.json()) as { lat: string; lon: string }[];
  const hit = rows[0];
  const point = hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  cache[key] = point;
  await saveGeoCache(cache);
  return point;
}

async function fetchPgaOrg(nowUnix: number): Promise<GolfEvent[]> {
  const res = await fetch("https://0TSYHLZXNU-dsn.algolia.net/1/indexes/live_events/query", {
    method: "POST",
    headers: {
      "X-Algolia-Application-Id": "0TSYHLZXNU",
      "X-Algolia-API-Key": "d8ebb3a3fea12e4a13e011816c2831ad",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: "",
      hitsPerPage: 1000,
      numericFilters: [`start_datetime_unix>=${nowUnix}`],
    }),
  });
  if (!res.ok) throw new Error(`PGA.org Algolia failed: ${res.status}`);
  const data = (await res.json()) as { hits?: PgaAlgoliaHit[] };
  const events: GolfEvent[] = [];
  for (const hit of data.hits ?? []) {
    const parsed = parsePgaHit(hit);
    if (parsed) events.push(parsed);
  }
  return events;
}

async function fetchTribeSection(
  baseUrl: string,
  sourceName: string,
  sectionName: string,
  minDate: string
): Promise<GolfEvent[]> {
  try {
    const url = `${baseUrl}/wp-json/tribe/events/v1/events?per_page=50&start_date=${minDate}`;
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { events?: TribeEvent[] };
    return (data.events ?? [])
      .map((e) => parseTribeEvent(e, sourceName, sectionName))
      .filter((e): e is GolfEvent => e !== null);
  } catch (err) {
    console.warn(`Tribe API skipped for ${sourceName}:`, (err as Error).message);
    return [];
  }
}

async function fetchTennPgaPages(minDate: string): Promise<GolfEvent[]> {
  const out: GolfEvent[] = [];
  try {
    const showUrl = "https://tennpga.com/tn-pga-show/";
    const res = await fetch(showUrl, { headers: { "User-Agent": BROWSER_UA } });
    if (res.ok) {
      const show = parseTennPgaShowHtml(await res.text(), showUrl, minDate);
      if (show) out.push(show);
    }
  } catch (err) {
    console.warn("TennPGA show fetch failed:", (err as Error).message);
  }
  try {
    const patUrl = "https://tennpga.com/pat-schedule/";
    const res = await fetch(patUrl, { headers: { "User-Agent": BROWSER_UA } });
    if (res.ok) {
      out.push(...parseTennPgaPatHtml(await res.text(), patUrl, minDate));
    }
  } catch (err) {
    console.warn("TennPGA PAT fetch failed:", (err as Error).message);
  }
  return out;
}

const ESPN_TOURS: { code: string; label: string }[] = [
  { code: "pga", label: "PGA Tour" },
  { code: "ntw", label: "Korn Ferry Tour" },
  { code: "lpga", label: "LPGA" },
  { code: "champions-tour", label: "PGA Tour Champions" },
];

async function fetchEspnTours(minDate: string): Promise<GolfEvent[]> {
  const out: GolfEvent[] = [];
  const year = Number(minDate.slice(0, 4));
  const years = [year, year + 1];

  for (const tour of ESPN_TOURS) {
    const seen = new Set<string>();
    for (const y of years) {
      try {
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/golf/${tour.code}/scoreboard?dates=${y}`,
          { headers: { "User-Agent": BROWSER_UA } }
        );
        if (!res.ok) continue;
        const data = (await res.json()) as {
          leagues?: { calendar?: { id: string; startDate: string }[] }[];
        };
        const cal = (data.leagues?.[0]?.calendar ?? []).filter(
          (c) => c.startDate >= minDate && !seen.has(c.id)
        );
        for (const item of cal) {
          seen.add(item.id);
          const evRes = await fetch(
            `https://sports.core.api.espn.com/v2/sports/golf/leagues/${tour.code}/events/${item.id}`,
            { headers: { "User-Agent": BROWSER_UA } }
          );
          if (!evRes.ok) continue;
          const payload = (await evRes.json()) as EspnEventPayload;
          const parsed = parseEspnEvent(payload, tour.code, tour.label, minDate);
          if (parsed && NEARBY_STATES.has(parsed.state)) {
            out.push(parsed);
          }
        }
      } catch (err) {
        console.warn(`ESPN ${tour.code} (${y}) failed:`, (err as Error).message);
      }
    }
  }
  return out;
}

async function main(): Promise<void> {
  const now = new Date();
  const minDate = now.toISOString().slice(0, 10);
  const nowUnix = Math.floor(now.getTime() / 1000);
  const geoCache = await loadGeoCache();

  console.log(`Sweeping regional golf events from ${minDate}…`);

  const [pgaEvents, tnTribe, alTribe, gaTribe, tnPages, espnEvents] = await Promise.all([
    fetchPgaOrg(nowUnix),
    fetchTribeSection("https://tennpga.com", "Tennessee PGA", "Tennessee", minDate),
    fetchTribeSection("https://alabamanwfloridapga.com", "Alabama-NW FL PGA", "Alabama - NW Florida", minDate),
    fetchTribeSection("https://georgiapga.com", "Georgia PGA", "Georgia", minDate),
    fetchTennPgaPages(minDate),
    fetchEspnTours(minDate),
  ]);

  const raw = [...pgaEvents, ...tnTribe, ...alTribe, ...gaTribe, ...tnPages, ...espnEvents];
  console.log(`Fetched ${raw.length} raw candidate events before geocoding & radius filter.`);

  // Geocode events that lack coordinates (and aren't virtual)
  for (const ev of raw) {
    if (ev.virtual || (ev.lat != null && ev.lng != null)) continue;
    if (!ev.city || !ev.state) continue;
    const queries = ev.venue
      ? [`${ev.venue}, ${ev.city}, ${ev.state}`, `${ev.city}, ${ev.state}`]
      : [`${ev.city}, ${ev.state}`];
    for (const q of queries) {
      const pt = await geocodePlace(q, geoCache);
      if (pt) {
        ev.lat = Math.round(pt.lat * 10000) / 10000;
        ev.lng = Math.round(pt.lng * 10000) / 10000;
        break;
      }
    }
  }

  // Keep events within MAX_SWEEP_HOURS of Nashville, plus virtual PGA Education events
  const deduped = new Map<string, GolfEvent>();
  for (const ev of raw) {
    if (ev.endDate < minDate) continue;
    if (ev.virtual) {
      // Keep virtual PGA education/coaching sessions
      if (ev.category === "education") {
        deduped.set(ev.id, ev);
      }
      continue;
    }
    if (ev.lat == null || ev.lng == null) continue;
    const hours = estHours(NASHVILLE, { lat: ev.lat, lng: ev.lng });
    if (hours <= MAX_SWEEP_HOURS) {
      deduped.set(ev.id, ev);
    }
  }

  const events = [...deduped.values()].sort(
    (a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title)
  );

  const countFor = (predicate: (e: GolfEvent) => boolean) => events.filter(predicate).length;
  const sources: SourceSummary[] = [
    {
      name: "PGA.org Events",
      url: "https://events.pga.org/search",
      count: countFor((e) => e.source === "PGA.org"),
      note: "PATs, PGA Education seminars, championships",
    },
    {
      name: "Tennessee PGA",
      url: "https://tennpga.com",
      count: countFor((e) => e.source === "Tennessee PGA"),
      note: "Section calendar, PAT schedule, TN PGA Show",
    },
    {
      name: "Alabama-NW FL & Georgia PGA",
      url: "https://alabamanwfloridapga.com",
      count: countFor((e) => e.source === "Alabama-NW FL PGA" || e.source === "Georgia PGA"),
      note: "Associate workshops & section events",
    },
    {
      name: "Pro Tours (ESPN 2027)",
      url: "https://www.espn.com/golf/schedule",
      count: countFor((e) => e.category === "tour"),
      note: "PGA Tour, Korn Ferry, LPGA, PGA Tour Champions",
    },
  ];

  const dataset: EventsDataset = {
    sweptAt: now.toISOString(),
    origin: { name: "Nashville, TN", ...NASHVILLE },
    maxSweepHours: MAX_SWEEP_HOURS,
    sources,
    events,
  };

  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(dataset, null, 2) + "\n");

  const within3h = events.filter(
    (e) => !e.virtual && e.lat != null && e.lng != null && estHours(NASHVILLE, { lat: e.lat, lng: e.lng }) <= 3
  );
  console.log(
    `Wrote ${events.length} events to public/data/events.json (${within3h.length} within 3h of Nashville, ${
      events.filter((e) => e.virtual).length
    } online).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
