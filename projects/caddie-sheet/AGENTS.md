# AGENTS.md

`caddie-sheet` is a Vite + TypeScript app with a single Netlify Function (`netlify/functions/golfkit.ts`) that proxies live GolfKit REST calls. It lives in the factory repo but must not import from `apps/` or `packages/`; it has its own pnpm root and lockfile.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` → http://localhost:5173 (set `GOLFKIT_API_KEY` in the shell to enable live GolfKit lookups via Vite's dev middleware)
- Gate: `pnpm check` (typecheck, Vitest, Vite build). Run it before committing.
- Deploy: Netlify site `caddie-sheet` builds from base directory `projects/caddie-sheet` on every push to `main` that touches it. Set `GOLFKIT_API_KEY` in Netlify environment variables for live course lookups.

## Layout

- `src/bag.ts`: player bag model (Dan & Misty presets, editable clubs, Stock Yardage v1 JSON importer, localStorage persistence for the user's own bag only). No DOM.
- `src/strategy.ts`: pure hole-by-hole caddie engine (plays-like elevation/altitude math, tee/approach/layup club selection, hazard carry/avoidance flags, green-slope miss sides, round club-frequency summary). No DOM.
- `src/sample.ts`: 100% synthetic 18-hole sample course ("Cumberland Creek (Sample)") for instant zero-cost demo mode. Never store GolfKit output here.
- `src/golfkit-client.ts`: browser client for `/api/golfkit` with in-memory-only session state and cost tracking.
- `src/golfkit-proxy.ts`: shared server-side GolfKit REST orchestration used by both `netlify/functions/golfkit.ts` and the Vite dev middleware.
- `netlify/functions/golfkit.ts`: Netlify Function v2 endpoint exposing `/api/golfkit` with `Cache-Control: private, no-store`.
- `src/main.ts`: Ball Flight dark UI, course search, tee picker, bag drawer, hole cards, round summary, and print trigger.
- `src/style.css`: Ball Flight dark theme tokens (matching `stock-yardage` and `dandenney.com/golf`) plus `@media print` yardage card rules.

## Rules

- Honor GolfKit's data terms strictly: never store GolfKit API responses in `localStorage`, IndexedDB, files, or git. Only the user's own bag and preferences persist locally.
- Keep `GOLFKIT_API_KEY` server-side only (never in client bundles or `VITE_*` vars).
- Keep strategy and bag parsing pure with Vitest coverage in `src/strategy.test.ts` and `src/bag.test.ts`.
- Preserve mobile usability at 390px with zero horizontal overflow.
- Commit convention: `feat(caddie-sheet): ...` / `fix(caddie-sheet): ...`.
