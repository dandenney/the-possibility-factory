import type { Point } from "./geo.ts";
import { normalizeTees, TEES_ENDPOINT, type ApiTee, type Tee } from "./tees.ts";

export interface Place extends Point {
  label: string;
}

const KNOWN: Record<string, Place> = {
  "st. petersburg, fl": { label: "St. Petersburg, FL", lat: 27.7712, lng: -82.634 },
  "martinsville, va": { label: "Martinsville, VA", lat: 36.6915, lng: -79.8725 },
  "nashville, tn": { label: "Nashville, TN", lat: 36.1627, lng: -86.7816 },
};

function cached<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: caching is optional.
  }
}

export async function geocode(query: string): Promise<Place> {
  const norm = query.trim().toLowerCase().replace(/\s+/g, " ");
  const known = KNOWN[norm] ?? cached<Place>(`grt:geo:${norm}`);
  if (known) return known;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Couldn't look up “${query}” (HTTP ${res.status}).`);
  const [hit] = (await res.json()) as { lat: string; lon: string }[];
  if (!hit) throw new Error(`Couldn't find “${query}”. Try a city and state, like “Asheville, NC”.`);
  const place = { label: query.trim(), lat: Number(hit.lat), lng: Number(hit.lon) };
  store(`grt:geo:${norm}`, place);
  return place;
}

export interface Route {
  /** [lat, lng] pairs for drawing. */
  line: [number, number][];
  legs: number[];
  hours: number;
  miles: number;
}

export async function drivingRoute(points: Point[]): Promise<Route> {
  const coords = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=simplified&geometries=geojson`);
  if (!res.ok) throw new Error(`The routing service returned HTTP ${res.status}.`);
  const body = (await res.json()) as {
    code: string;
    routes: { distance: number; duration: number; legs: { duration: number }[]; geometry: { coordinates: [number, number][] } }[];
  };
  const route = body.routes[0];
  if (body.code !== "Ok" || !route) throw new Error("No driving route between those places.");
  return {
    line: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    legs: route.legs.map((l) => l.duration / 3600),
    hours: route.duration / 3600,
    miles: route.distance / 1609.34,
  };
}

export class RateLimited extends Error {
  constructor(readonly daily: boolean) {
    super(daily ? "OpenGolfAPI's daily limit ran out." : "Too many OpenGolfAPI lookups at once.");
  }
}

export async function fetchTees(id: string): Promise<Tee[]> {
  const hit = cached<Tee[]>(`grt:tees:${id}`);
  if (hit) return hit;
  const res = await fetch(TEES_ENDPOINT(id));
  if (res.status === 429 || res.status === 402) {
    throw new RateLimited(res.status === 402 || res.headers.get("x-ratelimit-remaining") === "0");
  }
  let tees: Tee[] = [];
  if (res.ok) tees = normalizeTees(((await res.json()) as { tees?: ApiTee[] }).tees ?? []);
  else if (res.status !== 404) throw new Error(`OpenGolfAPI returned HTTP ${res.status}.`);
  store(`grt:tees:${id}`, tees);
  return tees;
}
