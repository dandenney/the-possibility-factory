import type { BagClub, Gender, PlayerBag } from "./types.ts";

export const BAG_STORAGE_KEY = "caddie-sheet:bags:v1";

export function defaultBags(): PlayerBag[] {
  return [
    {
      id: "dan",
      name: "Dan",
      gender: "M",
      handicapIndex: 24,
      clubs: [
        { id: "driver", label: "Driver", short: "Dr", carry: 215, teeCarry: 215, offTee: true },
        { id: "5w", label: "5 Wood", short: "5W", carry: 185, teeCarry: 192, offTee: true },
        { id: "4h", label: "4 Hybrid", short: "4H", carry: 170, teeCarry: 175, offTee: true },
        { id: "6i", label: "6 Iron", short: "6i", carry: 155, offTee: true },
        { id: "7i", label: "7 Iron", short: "7i", carry: 145, offTee: true },
        { id: "8i", label: "8 Iron", short: "8i", carry: 132, offTee: true },
        { id: "9i", label: "9 Iron", short: "9i", carry: 120, offTee: true },
        { id: "pw", label: "Pitching Wedge", short: "PW", carry: 106, offTee: true },
        { id: "gw", label: "Gap Wedge", short: "GW", carry: 90, offTee: true },
        { id: "sw", label: "Sand Wedge", short: "SW", carry: 72, offTee: true },
      ],
    },
    {
      id: "misty",
      name: "Misty",
      gender: "F",
      handicapIndex: 30,
      clubs: [
        { id: "driver", label: "Driver", short: "Dr", carry: 165, teeCarry: 165, offTee: true },
        { id: "5w", label: "5 Wood", short: "5W", carry: 140, teeCarry: 145, offTee: true },
        { id: "5h", label: "5 Hybrid", short: "5H", carry: 126, teeCarry: 130, offTee: true },
        { id: "7i", label: "7 Iron", short: "7i", carry: 112, offTee: true },
        { id: "8i", label: "8 Iron", short: "8i", carry: 100, offTee: true },
        { id: "9i", label: "9 Iron", short: "9i", carry: 88, offTee: true },
        { id: "pw", label: "Pitching Wedge", short: "PW", carry: 76, offTee: true },
        { id: "sw", label: "Sand Wedge", short: "SW", carry: 58, offTee: true },
      ],
    },
  ];
}

export function sortClubs(clubs: BagClub[]): BagClub[] {
  return [...clubs].sort((a, b) => (b.teeCarry ?? b.carry) - (a.teeCarry ?? a.carry));
}

export function driverCarryOf(bag: PlayerBag): number {
  const sorted = sortClubs(bag.clubs);
  const driver = sorted.find((c) => /driver|^dr$/i.test(c.label) || c.id === "driver");
  return driver?.teeCarry ?? driver?.carry ?? sorted[0]?.carry ?? 200;
}

export function loadBags(storage?: Pick<Storage, "getItem">): PlayerBag[] {
  if (!storage) return defaultBags();
  try {
    const raw = storage.getItem(BAG_STORAGE_KEY);
    if (!raw) return defaultBags();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return defaultBags();
    const valid = parsed.filter(
      (p): p is PlayerBag =>
        Boolean(p) &&
        typeof p === "object" &&
        typeof (p as PlayerBag).id === "string" &&
        typeof (p as PlayerBag).name === "string" &&
        Array.isArray((p as PlayerBag).clubs) &&
        (p as PlayerBag).clubs.length > 0,
    );
    return valid.length > 0 ? valid : defaultBags();
  } catch {
    return defaultBags();
  }
}

export function saveBags(bags: PlayerBag[], storage?: Pick<Storage, "setItem">): void {
  if (!storage) return;
  try {
    storage.setItem(BAG_STORAGE_KEY, JSON.stringify(bags));
  } catch {
    // Ignore quota/private-mode storage errors.
  }
}

interface StockYardageSpread {
  low?: number;
  typical?: number;
  high?: number;
  n?: number;
}

interface StockYardageExportClub {
  id: string;
  label: string;
  short: string;
  carry?: { tee?: StockYardageSpread; ground?: StockYardageSpread };
  total?: { tee?: StockYardageSpread; ground?: StockYardageSpread };
}

interface StockYardageExportPlayer {
  id: string;
  name: string;
  card?: StockYardageExportClub[];
}

interface StockYardageExport {
  format?: string;
  version?: number;
  players?: StockYardageExportPlayer[];
}

/**
 * Parse a Stock Yardage v1 JSON export into PlayerBag objects.
 * Falls back gracefully when a club only has tee or ground shots recorded.
 */
export function parseStockYardageJson(text: string, existing: PlayerBag[] = defaultBags()): PlayerBag[] {
  let data: StockYardageExport;
  try {
    data = JSON.parse(text) as StockYardageExport;
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  if (data.format !== "stock-yardage") {
    throw new Error('Expected a Stock Yardage export (`format: "stock-yardage"`).');
  }
  if ((data.version ?? 0) > 1) {
    throw new Error("That Stock Yardage export is from a newer version.");
  }
  const imported: PlayerBag[] = [];
  for (const p of data.players ?? []) {
    const clubs: BagClub[] = [];
    for (const c of p.card ?? []) {
      const teeTypical = c.carry?.tee?.typical ?? c.total?.tee?.typical;
      const groundTypical = c.carry?.ground?.typical ?? c.total?.ground?.typical;
      const isDriver = /driver|^dr$/i.test(c.label) || c.id === "driver";
      const carry = isDriver ? (teeTypical ?? groundTypical) : (groundTypical ?? teeTypical);
      if (typeof carry === "number" && Number.isFinite(carry) && carry >= 20 && carry <= 380) {
        clubs.push({
          id: String(c.id),
          label: String(c.label),
          short: String(c.short || c.label.slice(0, 3)),
          carry: Math.round(carry),
          ...(typeof teeTypical === "number" && Number.isFinite(teeTypical)
            ? { teeCarry: Math.round(teeTypical) }
            : {}),
          offTee: true,
        });
      }
    }
    if (clubs.length === 0) continue;
    const prev = existing.find((e) => e.id === p.id || e.name.toLowerCase() === String(p.name).toLowerCase());
    const gender: Gender = prev?.gender ?? (/misty/i.test(String(p.name)) ? "F" : "M");
    imported.push({
      id: String(p.id),
      name: String(p.name),
      gender,
      handicapIndex: prev?.handicapIndex ?? null,
      clubs: sortClubs(clubs),
    });
  }
  if (imported.length === 0) {
    throw new Error("No clubs with logged carry yardages found in that Stock Yardage export.");
  }
  return imported;
}
