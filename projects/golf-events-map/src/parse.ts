import type { EventCategory, GolfEvent } from "./types.ts";

export function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&#038;/g, "&")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8217;/g, "'")
    .replace(/&#8216;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripHtml(input: string): string {
  return decodeHtml(input.replace(/<[^>]+>/g, " "));
}

export function truncate(text: string, max = 200): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export function isoDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/(\d{4}-\d{2}-\d{2})/);
  return m?.[1] ?? null;
}

export interface PgaAlgoliaHit {
  objectID: string;
  title?: string;
  slug?: string;
  url?: string;
  event_url?: string;
  register_url?: string;
  website_url?: string;
  start_datetime?: string;
  end_datetime?: string;
  deadline_datetime?: string;
  event_categories?: string[];
  location_name?: string;
  city?: string;
  state?: string;
  section?: string;
  _geoloc?: { lat?: number; lng?: number };
  open_spots?: number | null;
  waitlist_count?: number | null;
  content?: string;
  excerpt_text?: string;
}

export function classifyPgaCategory(hit: PgaAlgoliaHit): EventCategory {
  const cats = (hit.event_categories ?? []).map((c) => c.toLowerCase());
  const title = (hit.title ?? "").toLowerCase();
  if (cats.some((c) => c.includes("playing ability")) || /\bpat\b|p\.a\.t\./i.test(title)) {
    return "pat";
  }
  if (
    cats.some((c) => c.includes("education")) ||
    /seminar|workshop|coaching|teaching|pgm|level\s+[123]/i.test(title)
  ) {
    return "education";
  }
  return "section";
}

export function parsePgaHit(hit: PgaAlgoliaHit): GolfEvent | null {
  const title = hit.title?.trim();
  const startDate = isoDate(hit.start_datetime);
  if (!title || !startDate) return null;
  const endDate = isoDate(hit.end_datetime) ?? startDate;

  const lat = typeof hit._geoloc?.lat === "number" ? hit._geoloc.lat : null;
  const lng = typeof hit._geoloc?.lng === "number" ? hit._geoloc.lng : null;
  const city = hit.city?.trim() || (lat == null ? "Online" : "");
  const state = hit.state?.trim().toUpperCase() || (lat == null ? "Online" : "");
  const virtual =
    (lat == null && !hit.state) ||
    /virtual|online|webinar/i.test(`${title} ${hit.location_name ?? ""}`);

  const eventUrl =
    hit.event_url ||
    hit.website_url ||
    (hit.url ? `https://events.pga.org${hit.url.startsWith("/") ? "" : "/"}${hit.url}` : "https://events.pga.org/search");

  const summaryRaw = hit.excerpt_text || (hit.content ? stripHtml(hit.content) : "");
  const summary = summaryRaw ? truncate(summaryRaw, 180) : undefined;

  return {
    id: `pga-${hit.objectID}`,
    title,
    category: classifyPgaCategory(hit),
    source: "PGA.org",
    section: hit.section || undefined,
    startDate,
    endDate,
    venue: hit.location_name?.trim() || undefined,
    city: virtual ? "Online" : city,
    state: virtual ? "Online" : state,
    lat: virtual ? null : lat,
    lng: virtual ? null : lng,
    virtual: virtual || undefined,
    url: eventUrl,
    registerUrl: hit.register_url || undefined,
    registrationDeadline: isoDate(hit.deadline_datetime) ?? undefined,
    openSpots: typeof hit.open_spots === "number" ? hit.open_spots : null,
    waitlistCount: typeof hit.waitlist_count === "number" ? hit.waitlist_count : null,
    summary,
  };
}

export interface TribeEvent {
  id: number | string;
  title?: string;
  description?: string;
  url?: string;
  start_date?: string;
  end_date?: string;
  venue?: {
    venue?: string;
    city?: string;
    state?: string;
    province?: string;
    geo_lat?: number | string;
    geo_lng?: number | string;
  };
  categories?: { name?: string }[];
}

export function parseTribeEvent(ev: TribeEvent, sourceName: string, sectionName: string): GolfEvent | null {
  const title = ev.title ? decodeHtml(ev.title) : "";
  const startDate = isoDate(ev.start_date);
  if (!title || !startDate) return null;
  const endDate = isoDate(ev.end_date) ?? startDate;

  const venueName = ev.venue?.venue ? decodeHtml(ev.venue.venue) : undefined;
  const city = ev.venue?.city?.trim() || "";
  const state = (ev.venue?.state || ev.venue?.province || "").trim().toUpperCase();
  const virtual =
    (!city && !state) || /virtual|webinar|zoom|online/i.test(`${title} ${venueName ?? ""}`);

  const rawLat = ev.venue?.geo_lat != null ? Number(ev.venue.geo_lat) : NaN;
  const rawLng = ev.venue?.geo_lng != null ? Number(ev.venue.geo_lng) : NaN;
  const lat = !virtual && Number.isFinite(rawLat) && rawLat !== 0 ? rawLat : null;
  const lng = !virtual && Number.isFinite(rawLng) && rawLng !== 0 ? rawLng : null;

  const lower = `${title} ${(ev.categories ?? []).map((c) => c.name ?? "").join(" ")}`.toLowerCase();
  let category: EventCategory = "section";
  if (/\bpat\b|playing ability/i.test(lower)) category = "pat";
  else if (/workshop|seminar|education|coach|associate|teaching|clinic/i.test(lower)) category = "education";

  const summary = ev.description ? truncate(stripHtml(ev.description), 180) : undefined;

  return {
    id: `tribe-${sectionName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${ev.id}`,
    title,
    category,
    source: sourceName,
    section: sectionName,
    startDate,
    endDate,
    venue: venueName,
    city: virtual ? "Online" : city,
    state: virtual ? "Online" : state,
    lat,
    lng,
    virtual: virtual || undefined,
    url: ev.url || "https://tennpga.com",
    summary,
  };
}

const MONTHS: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
};

/** Parse the Tennessee PGA Merchandise Show page when it lists a future show date range. */
export function parseTennPgaShowHtml(html: string, url: string, minDate: string): GolfEvent | null {
  const text = stripHtml(html);
  // Matches e.g. "February 22-23, 2027" or "February 22–23, 2027"
  const m = text.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?,\s*(202\d)\b/i
  );
  if (!m) return null;
  const month = MONTHS[m[1]!.toLowerCase()];
  if (!month) return null;
  const year = m[4]!;
  const startDay = m[2]!.padStart(2, "0");
  const endDay = (m[3] ?? m[2]!).padStart(2, "0");
  const startDate = `${year}-${month}-${startDay}`;
  const endDate = `${year}-${month}-${endDay}`;
  if (endDate < minDate) return null;

  const venueMatch = text.match(/held at\s+([^.,]+?)(?:\s+on\s|\s+in\s|[.,])/i);
  const venue = venueMatch?.[1]?.trim() || "The Factory at Franklin";

  return {
    id: `tennpga-show-${year}`,
    title: `${year} Tennessee PGA Merchandise Show`,
    category: "section",
    source: "Tennessee PGA",
    section: "Tennessee",
    startDate,
    endDate,
    venue,
    city: "Franklin",
    state: "TN",
    lat: 35.9296,
    lng: -86.8576,
    url,
    summary:
      "Annual Tennessee PGA section merchandise show with vendor appointments, facility networking, and education sessions for members and associates.",
  };
}

/** Parse any future PAT dates listed on https://tennpga.com/pat-schedule/. */
export function parseTennPgaPatHtml(html: string, url: string, minDate: string): GolfEvent[] {
  const text = stripHtml(html);
  const blocks = text.split(/\bSITE:\s*/i).slice(1);
  const events: GolfEvent[] = [];

  for (const block of blocks) {
    const siteMatch = block.match(/^([^\n]+?)(?:\s+HOST PROFESSIONAL:|\s+SITE ADDRESS:)/i);
    const addrMatch = block.match(/SITE ADDRESS:\s*([^]+?)(?:\s+SITE PHONE|\s+DATE OF PAT)/i);
    const dateMatch = block.match(
      /DATE OF PAT:\s*(?:[A-Za-z]+,\s*)?(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(202\d)/i
    );
    if (!siteMatch || !dateMatch) continue;
    const month = MONTHS[dateMatch[1]!.toLowerCase()];
    if (!month) continue;
    const startDate = `${dateMatch[3]}-${month}-${dateMatch[2]!.padStart(2, "0")}`;
    if (startDate < minDate) continue;

    const venue = siteMatch[1]!.trim();
    const addr = addrMatch?.[1]?.trim() ?? "";
    const csMatch = addr.match(/,\s*([^,]+),\s*([A-Z]{2})\b/);
    const city = csMatch?.[1]?.trim() ?? "Tennessee";
    const state = csMatch?.[2]?.trim() ?? "TN";

    const regMatch = block.match(/REGISTRATION:\s*([^]+?)(?:\s+SIZE OF FIELD|\s+SITE CHARGES)/i);
    const feeMatch = block.match(/SITE CHARGES:\s*([^]+?)(?:\s+PRACTICE ROUNDS|\s+TENATIVE|\s+TENTATIVE)/i);
    const parts = [
      "36-hole PGA Playing Ability Test (Tennessee PGA Section).",
      regMatch ? `Registration: ${regMatch[1]!.trim()}.` : "",
      feeMatch ? `Site charges: ${feeMatch[1]!.trim()}.` : "",
    ].filter(Boolean);

    events.push({
      id: `tennpga-pat-${startDate}-${venue.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      title: `PAT @ ${venue}`,
      category: "pat",
      source: "Tennessee PGA",
      section: "Tennessee",
      startDate,
      endDate: startDate,
      venue,
      city,
      state,
      lat: null,
      lng: null,
      url,
      summary: truncate(parts.join(" "), 200),
    });
  }
  return events;
}

export interface EspnEventPayload {
  id: string;
  name?: string;
  date?: string;
  endDate?: string;
  courses?: {
    name?: string;
    address?: { city?: string; state?: string; country?: string };
  }[];
  links?: { href?: string; rel?: string[] }[];
}

export function parseEspnEvent(
  ev: EspnEventPayload,
  tourCode: string,
  tourLabel: string,
  minDate: string
): GolfEvent | null {
  const title = ev.name?.trim();
  const startDate = isoDate(ev.date);
  if (!title || !startDate) return null;
  const endDate = isoDate(ev.endDate) ?? startDate;
  if (endDate < minDate) return null;

  const course = ev.courses?.[0];
  const city = course?.address?.city?.trim() ?? "";
  const state = course?.address?.state?.trim().toUpperCase() ?? "";
  if (!city || !state) return null;

  const url =
    ev.links?.find((l) => l.href && (l.rel?.includes("leaderboard") || l.rel?.includes("summary")))?.href ||
    ev.links?.[0]?.href ||
    `https://www.espn.com/golf/leaderboard?tournamentId=${ev.id}`;

  return {
    id: `espn-${tourCode}-${ev.id}`,
    title,
    category: "tour",
    source: tourLabel,
    startDate,
    endDate,
    venue: course?.name?.trim() || undefined,
    city,
    state,
    lat: null,
    lng: null,
    url,
    summary: `${tourLabel} tournament stop at ${course?.name ?? `${city}, ${state}`}. Check the tournament site for volunteer, marshaling, and spectator info.`,
  };
}
