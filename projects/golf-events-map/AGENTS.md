# AGENTS.md: golf-events-map

Static Vite + TypeScript + Leaflet, no framework. Self-contained: own `package.json`, lockfile and `pnpm-workspace.yaml`; never import from `apps/` or `packages/`.

Deploy: Netlify site `golf-events-map`, base directory `projects/golf-events-map`.

## Commands

- Install: `pnpm install`
- Dev: `pnpm dev`
- Refresh data: `pnpm data:events`
- Gate: `pnpm check` (typecheck + vitest + build)

## Layout

- `scripts/fetch-events.ts`: sweeps PGA.org Algolia (`live_events`), regional PGA Section Tribe Events APIs (Tennessee, Alabama-NW Florida, Georgia), TennPGA show/PAT pages, and ESPN 2027 golf schedules (`pga`, `ntw`, `lpga`, `champions-tour`), geocoding venues via cached Nominatim lookups in `.cache/geocodes.json`, and writes `public/data/events.json`.
- `src/types.ts`: shared `GolfEvent`, `EventsDataset`, and `EventCategory` types.
- `src/geo.ts`: haversine distance and calibrated Southeast drive-time estimate (`estHours`).
- `src/events.ts`: filtering by origin, drive-time limit, category, online toggle, month grouping, and Side by Side deep-link builder.
- `src/parse.ts`: pure parsers for PGA.org hits, Tribe Events API payloads, TennPGA show/PAT HTML, and ESPN event payloads.
- `src/map.ts` / `src/main.ts`: Leaflet map and UI.
- `public/data/events.json` is committed and served with `Access-Control-Allow-Origin: *`.

## Rules

- Only show events fetched from live public sources. Never hand-invent dates or venues.
- Keep `Referrer-Policy = "strict-origin-when-cross-origin"` in `netlify.toml` so OSM tiles load.
- Keep `Access-Control-Allow-Origin = "*"` on `/data/*` so `side-by-side` can fetch `events.json`.
- Be polite to Nominatim (1 req/sec, custom User-Agent, persistent `.cache/geocodes.json`).
- Vitest covers all non-DOM logic (`src/geo.ts`, `src/events.ts`, `src/parse.ts`). Run `pnpm check` before committing.
