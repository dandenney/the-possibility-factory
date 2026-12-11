# AGENTS.md

`bag-gapping-console` is a static Vite + React + TypeScript app (Node 22.12+) powered by `@ambientcss/css` and `@ambientcss/components`. It lives in the factory repo but must not import from `apps/` or `packages/`; it has its own pnpm root and lockfile.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` → http://localhost:5173
- Gate: `pnpm check` (typecheck, Vitest, Vite build). Run it before committing.
- Deploy: Netlify site `bag-gapping-console` builds from base directory `projects/bag-gapping-console` on every push to `main` that touches it.

## Layout

- `src/gapping.ts`: Pure TypeScript golf bag model, presets, effective carry math (base carry + loft trim + tee/turf offset), gap classification (`good` / `tight` / `stretch` / `overlap` / `dead`), bag diagnostics, URL hash encode/decode, and Stock Yardage v1 JSON import. No DOM.
- `src/gapping.test.ts`: Vitest unit tests covering carry math, gap thresholds, diagnostics, URL round-trips, and Stock Yardage import.
- `src/App.tsx`: Hardware console UI using `AmbientProvider`, `AmbientPanel`, `AmbientFader`, `AmbientKnob`, `AmbientSwitch`, `AmbientButton`, and Ambient CSS material/emissive classes.
- `src/console.css`: Hardware chassis styling, recessed glass readout, responsive mobile tray, and Ball Flight / Ambient CSS lighting tokens.
- `public/og.png`: Social preview card (1200x630) rendered from the live site.

## Rules

- Local-only. No backend, analytics, or external API calls.
- Keep gapping math and import logic pure in `src/gapping.ts` with Vitest coverage.
- Preserve mobile usability at 390px with zero page-level horizontal overflow.
- Commit convention: `feat(bag-gapping-console): ...` / `fix(bag-gapping-console): ...`.
