export const CATEGORIES = [
  "Desktop Apps",
  "AI & Agents",
  "Ports & CLIs",
  "Graphics & WASM",
  "Simulations",
  "Libraries & Tooling",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const STATUSES = ["Active", "Demo", "Experimental"] as const;

export type Status = (typeof STATUSES)[number];

export type SortMode = "featured" | "newest" | "category";

export interface EntrySummary {
  slug: string;
  title: string;
  specimen: string;
  creator: string;
  creatorUrl: string;
  repo: string;
  demo?: string;
  xPost?: string;
  media?: string;
  mediaAlt?: string;
  category: Category;
  status: Status;
  featured: boolean;
  addedAt: string;
  bloodVersion?: string;
  metric?: string;
  summary: string;
  demonstrates: string;
  tags: string[];
}

export function sortEntries<T extends Pick<EntrySummary, "featured" | "addedAt" | "category" | "specimen" | "title">>(
  items: readonly T[],
  mode: SortMode,
): T[] {
  const copy = [...items];
  if (mode === "featured") {
    return copy.sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.addedAt !== b.addedAt) return b.addedAt.localeCompare(a.addedAt);
      return a.specimen.localeCompare(b.specimen);
    });
  }
  if (mode === "newest") {
    return copy.sort((a, b) => {
      if (a.addedAt !== b.addedAt) return b.addedAt.localeCompare(a.addedAt);
      return b.specimen.localeCompare(a.specimen);
    });
  }
  return copy.sort((a, b) => {
    const catDiff = CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

export function groupByCategory<T extends Pick<EntrySummary, "category">>(items: readonly T[]): Map<Category, T[]> {
  const grouped = new Map<Category, T[]>();
  for (const cat of CATEGORIES) {
    const bucket = items.filter((item) => item.category === cat);
    if (bucket.length > 0) grouped.set(cat, bucket);
  }
  return grouped;
}

export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
