import { estHours, miles, type Point } from "./geo.ts";
import type { EventCategory, GolfEvent } from "./types.ts";

export interface EventWithDistance extends GolfEvent {
  miles: number | null;
  driveHours: number | null;
}

export interface FilterOptions {
  origin: Point;
  maxHours: number;
  category: EventCategory | "all";
  includeVirtual: boolean;
  today?: string; // YYYY-MM-DD
}

export const SIDE_BY_SIDE_BASE = "https://side-by-side-two.vercel.app";

export function withDistance(events: GolfEvent[], origin: Point): EventWithDistance[] {
  return events.map((ev) => {
    if (ev.virtual || ev.lat == null || ev.lng == null) {
      return { ...ev, miles: null, driveHours: null };
    }
    const p = { lat: ev.lat, lng: ev.lng };
    return {
      ...ev,
      miles: Math.round(miles(origin, p)),
      driveHours: estHours(origin, p),
    };
  });
}

export function filterEvents(events: GolfEvent[], opts: FilterOptions): EventWithDistance[] {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  return withDistance(events, opts.origin)
    .filter((ev) => {
      if (ev.endDate < today) return false;
      if (opts.category !== "all" && ev.category !== opts.category) return false;
      if (ev.virtual) return opts.includeVirtual;
      if (ev.driveHours == null) return false;
      return ev.driveHours <= opts.maxHours;
    })
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || (a.driveHours ?? 99) - (b.driveHours ?? 99));
}

export function countByCategory(
  events: GolfEvent[],
  opts: Omit<FilterOptions, "category">
): Record<EventCategory | "all", number> {
  const base = filterEvents(events, { ...opts, category: "all" });
  const counts: Record<EventCategory | "all", number> = {
    all: base.length,
    pat: 0,
    education: 0,
    section: 0,
    tour: 0,
  };
  for (const ev of base) {
    counts[ev.category] += 1;
  }
  return counts;
}

export interface MonthGroup {
  key: string; // YYYY-MM
  label: string; // e.g. "February 2027"
  events: EventWithDistance[];
}

export function groupByMonth(events: EventWithDistance[]): MonthGroup[] {
  const map = new Map<string, EventWithDistance[]>();
  for (const ev of events) {
    const key = ev.startDate.slice(0, 7);
    const list = map.get(key) ?? [];
    list.push(ev);
    map.set(key, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => {
      const [y, m] = key.split("-").map(Number);
      const label = new Date(Date.UTC(y!, (m ?? 1) - 1, 1)).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
      return { key, label, events: list };
    });
}

export function formatDateRange(startDate: string, endDate: string): string {
  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1)).toLocaleDateString("en-US", {
      ...opts,
      timeZone: "UTC",
    });
  };
  if (startDate === endDate) {
    return fmt(startDate, { month: "short", day: "numeric", year: "numeric" });
  }
  if (startDate.slice(0, 7) === endDate.slice(0, 7)) {
    const s = fmt(startDate, { month: "short", day: "numeric" });
    const d2 = Number(endDate.slice(8, 10));
    const y = startDate.slice(0, 4);
    return `${s}–${d2}, ${y}`;
  }
  return `${fmt(startDate, { month: "short", day: "numeric" })} – ${fmt(endDate, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

export function formatLocation(ev: Pick<GolfEvent, "venue" | "city" | "state" | "virtual">): string {
  if (ev.virtual) return "Online";
  const place = ev.city && ev.state ? `${ev.city}, ${ev.state}` : ev.city || ev.state;
  return ev.venue ? `${ev.venue} · ${place}` : place;
}

/** Deep-link into Side by Side's Upcoming sheet with this event pre-filled. */
export function buildSideBySideUrl(ev: GolfEvent, baseUrl = SIDE_BY_SIDE_BASE): string {
  const params = new URLSearchParams();
  params.set("addEvent", "1");
  params.set("title", ev.title);
  params.set("startDate", ev.startDate);
  params.set("endDate", ev.endDate);
  const location = formatLocation(ev);
  if (location) params.set("location", location);
  if (ev.registerUrl || ev.url) params.set("url", ev.registerUrl || ev.url);
  const descParts = [
    ev.source,
    ev.registrationDeadline ? `Reg deadline: ${ev.registrationDeadline}` : "",
    ev.summary ?? "",
  ].filter(Boolean);
  if (descParts.length) params.set("description", descParts.join(" · ").slice(0, 400));
  return `${baseUrl.replace(/\/$/, "")}/?${params.toString()}`;
}
