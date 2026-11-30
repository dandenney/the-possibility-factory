# AGENTS.md: golf-road-trip

Static Vite + TypeScript, no framework. Self-contained: own `package.json`, lockfile and `pnpm-workspace.yaml`; never import from `apps/` or `packages/`.

## Layout

- `src/courses.ts`: course rows, the private/military exclusion rule, GolfNow search links.
- `src/tees.ts`: normalizes OpenGolfAPI tee sets (merges men's/women's slope for the same tee).
- `src/score.ts`: the beginner score. Keep the parts (length, slope, step-up room) visible in the UI.
- `src/geo.ts`: straight-line drive-time estimate (calibrated on OSRM) and the reach rule.
- `src/plan.ts`: ordering stops, packing them into days, the "Pick for me" beam search and "why not" swaps.
- `src/api.ts`: Nominatim geocoding, OSRM routes, OpenGolfAPI tee lookups, all cached in localStorage.
- `src/main.ts` / `src/map.ts`: UI and Leaflet map.
- `public/data/courses.json` (from `pnpm data:courses`) `public/data/tees.json` (from `pnpm data:tees`) and `public/data/extras.json` (from `pnpm data:extras`) are committed.
- Extras are for judgment only and never feed the score. Water and bunker counts come from OpenStreetMap mapping, so an unmapped course shows nothing rather than "no water".

## Rules

- Only drop courses labeled private (not private/resort) or military. Don't filter on "public".
- Score on the shortest tee, never the headline yardage. Longleaf Golf Family Club (Semi-Private, 6,684 headline, 2,423 Right Start) is the acceptance test in `src/logic.test.ts`.
- Don't add a yardage cutoff unless Dan asks; show the numbers.
- Courses without tees stay listed as unscored.
- Keep OpenGolfAPI attribution (ODbL, source=OpenGolf) in the footer and data files.
- Vitest covers everything outside the DOM. Run `pnpm check` before committing.
