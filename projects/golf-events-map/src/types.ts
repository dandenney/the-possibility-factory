export type EventCategory = "pat" | "education" | "section" | "tour";

export interface GolfEvent {
  id: string;
  title: string;
  category: EventCategory;
  source: string;
  section?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  venue?: string;
  city: string;
  state: string;
  lat: number | null;
  lng: number | null;
  virtual?: boolean;
  url: string;
  registerUrl?: string;
  registrationDeadline?: string; // YYYY-MM-DD
  openSpots?: number | null;
  waitlistCount?: number | null;
  summary?: string;
}

export interface SourceSummary {
  name: string;
  url: string;
  count: number;
  note?: string;
}

export interface EventsDataset {
  sweptAt: string;
  origin: { name: string; lat: number; lng: number };
  maxSweepHours: number;
  sources: SourceSummary[];
  events: GolfEvent[];
}

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  pat: "Playing Ability Test",
  education: "PGA Education & Workshops",
  section: "Section & Shows",
  tour: "Pro Tours",
};

export const CATEGORY_SHORT: Record<EventCategory, string> = {
  pat: "PAT",
  education: "Education",
  section: "Section & Shows",
  tour: "Pro Tour",
};
