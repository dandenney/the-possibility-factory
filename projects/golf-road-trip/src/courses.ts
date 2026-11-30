/** A course row as shipped in public/data/courses.json. */
export interface Course {
  id: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  type: string;
  holes: number | null;
  par: number | null;
  website: string;
}

export const COURSE_FIELDS = ["id", "name", "city", "state", "lat", "lng", "type", "holes", "par", "website"] as const;
type Row = [string, string, string, string, number, number, string, number | null, number | null, string];

export interface CourseFile {
  source: string;
  attribution: string;
  generated: string;
  excluded: number;
  fields: readonly string[];
  rows: Row[];
}

/**
 * Only courses explicitly labeled private (without a resort) or military are dropped.
 * Semi-private, resort and unlabeled courses stay, because labels like Longleaf's "Semi-Private"
 * hide courses anyone can book.
 */
export function isExcludedType(type: string | null | undefined): boolean {
  const parts = (type ?? "").toLowerCase().split("/").map((p) => p.trim());
  if (parts.includes("military")) return true;
  return parts.includes("private") && !parts.includes("resort");
}

/** Normalizes the type label's casing for display: "public/municipal" -> "Public/Municipal". */
export function typeLabel(type: string): string {
  if (!type) return "Unlabeled";
  return type
    .split("/")
    .map((p) => p.trim().replace(/(^|-)([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase()))
    .join("/");
}

export function toRow(c: Course): Row {
  return [c.id, c.name, c.city, c.state, c.lat, c.lng, c.type, c.holes, c.par, c.website];
}

export function fromRow(r: Row): Course {
  const [id, name, city, state, lat, lng, type, holes, par, website] = r;
  return { id, name, city, state, lat, lng, type, holes, par, website };
}

export function isPar3Course(c: Pick<Course, "holes" | "par">): boolean {
  if (!c.holes || !c.par) return false;
  return c.par / c.holes < 3.6;
}

export function golfNowUrl(c: Pick<Course, "name" | "state">): string {
  return `https://www.golfnow.com/tee-times?q=${encodeURIComponent(`${c.name} ${c.state}`).replace(/%20/g, "+")}`;
}

export function photosUrl(c: Pick<Course, "name" | "city" | "state">): string {
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent([c.name, c.city, c.state].filter(Boolean).join(" "))}`;
}
