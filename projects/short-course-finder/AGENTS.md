# AGENTS.md

`short-course-finder` is a Vite + TypeScript + Leaflet app with a single Netlify Function (`netlify/functions/golfkit.ts`) that proxies live GolfKit REST calls. It lives in the factory repo but must not import from `apps/` or `packages/`; it has its own pnpm root and lockfile.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` -> http://localhost:5173 (set `GOLFKIT_API_KEY` in the shell to enable live GolfKit lookups via Vite's dev middleware)
- Gate: `pnpm check` (typecheck, Vitest, Vite build). Run it before committing.
- Deploy: Netlify site `short-course-finder` builds from base directory `projects/short-course-finder`. Set `GOLFKIT_API_KEY` in Netlify environment variables for live lookups.

## Layout

- `src/types.ts`: shared types for course summaries, hole strips, search responses, and saved statuses.
- `src/classify.ts`: pure par-3 / executive / likely-short classification, deduplication, and external link helpers. No DOM.
- `src/saved.ts`: localStorage persistence for the user's own `Want to play` / `Played` tags keyed strictly by `courseId`.
- `src/sample.ts`: 100% synthetic demo dataset so the UI previews immediately at zero API cost. Never store GolfKit output here.
- `src/golfkit-proxy.ts`: server-side Nominatim geocoding + GolfKit REST orchestration shared by `netlify/functions/golfkit.ts` and `vite.config.ts`.
- `src/golfkit-client.ts`: browser client for `/api/golfkit` with in-memory-only session state and cost tracking.
- `src/map.ts`: Leaflet dark map with color-coded markers and "Search this area" support.
- `src/main.ts` / `src/style.css`: Ball Flight dark UI, search bar, filter pills, course cards, and mobile layout.

## Rules

- Honor GolfKit's data terms strictly: never store GolfKit API responses in `localStorage`, IndexedDB, files, or git. Only `courseId` and the user's own status/notes persist locally.
- Keep `GOLFKIT_API_KEY` server-side only (never in client bundles or `VITE_*` vars).
- Keep `netlify.toml` `Referrer-Policy` at `strict-origin-when-cross-origin` so OpenStreetMap tiles load in production.
- Keep classification and saved-list logic pure with Vitest coverage in `src/classify.test.ts` and `src/saved.test.ts`.
- Preserve mobile usability at 390px with zero horizontal overflow.
- Commit convention: `feat(short-course-finder): ...` / `fix(short-course-finder): ...`.
