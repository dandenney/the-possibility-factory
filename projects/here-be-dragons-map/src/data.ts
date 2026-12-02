import { miles, type Point } from "./geo.ts";
import { catalog, norm, ORIGINAL, type Family, type Product } from "./products.ts";

export type StoreRow = [name: string, address: string, city: string, state: string, lat: number, lng: number, onPremise: 0 | 1, products: string[]];

export interface FinderFile {
  fetchedAt: string;
  source: string;
  radiusMiles: number;
  maxPerMetro: number;
  categories: { beer: string[]; spirits: string[] };
  metros: { name: string; state: string; lat: number; lng: number; found: number; capped: boolean }[];
  stores: StoreRow[];
}

export interface Store extends Point {
  id: number;
  name: string;
  address: string;
  city: string;
  state: string;
  onPremise: boolean;
  products: Product[];
}

export interface Dataset {
  fetchedAt: string;
  radiusMiles: number;
  maxPerMetro: number;
  products: Product[];
  stores: Store[];
  metros: FinderFile["metros"];
}

const FAMILY_ORDER: Family[] = ["dm", "beer", "spirits"];

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s\-/'(])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());

export function load(file: FinderFile): Dataset {
  const codes = new Set(file.stores.flatMap((s) => s[7]));
  const byCode = catalog(codes, file.categories.beer, file.categories.spirits);
  const order = (p: Product) => FAMILY_ORDER.indexOf(p.family) * 2 + (p.original ? 0 : 1);
  const products = [...byCode.values()].sort((a, b) => order(a) - order(b) || a.label.localeCompare(b.label));
  const rank = new Map(products.map((p, i) => [p.code, i]));
  const stores = file.stores.map(([name, address, city, state, lat, lng, on, codes], id) => ({
    id,
    name: titleCase(name),
    address: titleCase(address),
    city: titleCase(city),
    state,
    lat,
    lng,
    onPremise: on === 1,
    products: codes
      .map((c) => byCode.get(c))
      .filter((p): p is Product => !!p)
      .sort((a, b) => (rank.get(a.code) ?? 0) - (rank.get(b.code) ?? 0)),
  }));
  return { fetchedAt: file.fetchedAt, radiusMiles: file.radiusMiles, maxPerMetro: file.maxPerMetro, products, stores, metros: file.metros };
}

export interface ProductTally {
  product: Product;
  stores: number;
  states: string[];
  nearest?: { store: Store; miles: number };
}

/** How many stores carry each product, optionally with the nearest one to a point. Products nobody carries are dropped. */
export function tally(stores: Store[], products: Product[], from?: Point): ProductTally[] {
  const out = new Map<string, ProductTally & { stateSet: Set<string> }>();
  for (const s of stores) {
    const d = from ? miles(from, s) : 0;
    for (const p of s.products) {
      let t = out.get(p.code);
      if (!t) out.set(p.code, (t = { product: p, stores: 0, states: [], stateSet: new Set() }));
      t.stores++;
      t.stateSet.add(s.state);
      if (from && (!t.nearest || d < t.nearest.miles)) t.nearest = { store: s, miles: d };
    }
  }
  return products
    .map((p) => out.get(p.code))
    .filter((t): t is ProductTally & { stateSet: Set<string> } => !!t)
    .map(({ stateSet, ...t }) => ({ ...t, states: [...stateSet].sort() }));
}

export function within(stores: Store[], from: Point, radius: number): (Store & { miles: number })[] {
  return stores
    .map((s) => ({ ...s, miles: miles(from, s) }))
    .filter((s) => s.miles <= radius)
    .sort((a, b) => a.miles - b.miles);
}

export const variants = (stores: Store[]) => new Set(stores.flatMap((s) => s.products.filter((p) => p.family === "dm").map((p) => p.code)));

export interface MetroVariety {
  name: string;
  state: string;
  lat: number;
  lng: number;
  stores: number;
  capped: boolean;
  dragons: number;
  onlyOriginal: boolean;
}

/** For each searched metro: places within the sweep radius and how many distinct Dragon's Milk beers they carry. */
export function metroVariety(data: Dataset): MetroVariety[] {
  return data.metros
    .map((m) => {
      const near = within(data.stores, m, data.radiusMiles);
      const v = variants(near);
      return {
        name: m.name,
        state: m.state,
        lat: m.lat,
        lng: m.lng,
        stores: near.length,
        capped: m.capped,
        dragons: v.size,
        onlyOriginal: v.size === 1 && [...v].every((c) => norm(c) === ORIGINAL),
      };
    })
    .sort((a, b) => b.dragons - a.dragons || b.stores - a.stores);
}

export interface StateTally {
  state: string;
  stores: number;
  dragons: number;
}

export function byState(stores: Store[]): StateTally[] {
  const m = new Map<string, Store[]>();
  for (const s of stores) m.set(s.state, [...(m.get(s.state) ?? []), s]);
  return [...m.entries()]
    .map(([state, list]) => ({ state, stores: list.length, dragons: variants(list).size }))
    .sort((a, b) => b.dragons - a.dragons || b.stores - a.stores);
}
