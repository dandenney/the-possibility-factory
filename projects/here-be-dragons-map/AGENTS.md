# AGENTS.md: here-be-dragons-map

Static Vite + TypeScript + Leaflet, no framework. Self-contained: own `package.json`, lockfile and `pnpm-workspace.yaml`; never import from `apps/` or `packages/`.

## Layout

- `scripts/fetch-finder.ts`: sweeps New Holland's store finder (VIP, `finder.vtinfo.com`, `custID=NHB`) 50 mi around each city in `scripts/metros.ts`. Resumable via `.cache/`, throttled, backs off on HTTP 429.
- `src/parse.ts`: parses finder result HTML and filter menus. Shared by the script and tests.
- `src/products.ts`: readable names for VIP's 25-character brand codes and the Dragon's Milk / beer / spirits families.
- `src/data.ts`: loads `public/data/finder.json`, tallies products, metro variety, per-state rollups.
- `src/main.ts` / `src/map.ts`: UI and Leaflet canvas map.
- `public/data/finder.json` is committed. Rebuild with `pnpm data:finder` (`--fresh` to ignore the cache).

## Rules

- Only show what the finder lists. Don't add hand-written "they get X" claims.
- The finder is distributor sales, not live stock. Keep the "call ahead" caveat and the sweep date in the footer.
- Metros that hit the page cap show `+` on their place count. Don't present capped counts as totals.
- Be polite to the finder: keep the delay between requests and the 429 backoff.
- An empty first page is re-checked once on a fresh session before it counts as "nothing here".
- New brand codes fall back to title case. Add a readable label in `src/products.ts` when one shows up.
- Vitest covers everything outside the DOM. Run `pnpm check` before committing.
