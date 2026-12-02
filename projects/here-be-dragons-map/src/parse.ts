export interface RawStore {
  name: string;
  address: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  onPremise: boolean;
  products: string[];
}

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

/** Parses one page of finder search results (HTML fragment). */
export function parseResults(html: string): { stores: RawStore[]; more: boolean } {
  const stores = html
    .split("<article")
    .slice(1)
    .map((a): RawStore | null => {
      const lat = parseFloat(a.match(/data-latitude="([^"]*)"/)?.[1] ?? "");
      const lng = parseFloat(a.match(/data-longitude="([^"]*)"/)?.[1] ?? "");
      const name = a.match(/finder_dba_text"[^>]*>([^<]*)/)?.[1];
      if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
      const address = a.match(/class="finder_address"[^>]*>\s*<span>([^<]*)/)?.[1] ?? "";
      return {
        name: decode(name),
        address: decode(address),
        city: decode(a.match(/finder_address_city">([^<]*)/)?.[1] ?? ""),
        state: decode(a.match(/finder_address_state">([^<]*)/)?.[1] ?? ""),
        lat,
        lng,
        onPremise: a.includes("on_prem_icon"),
        products: [...a.matchAll(/popover_card_item col">([^<]*)/g)].map((m) => decode(m[1] ?? "")).filter(Boolean),
      };
    })
    .filter((s): s is RawStore => s !== null);
  return { stores, more: html.includes('id="more_results_button"') };
}

/** Parses a filterMenu response into the option values (blank "Any" dropped). */
export function parseOptions(html: string): string[] {
  return [...html.matchAll(/<option value="([^"]*)"/g)].map((m) => decode(m[1] ?? "")).filter(Boolean);
}
