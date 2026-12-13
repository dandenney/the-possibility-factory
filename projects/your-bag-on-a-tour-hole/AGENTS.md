# AGENTS.md

`your-bag-on-a-tour-hole` is a static Vite + TypeScript app (Node 22.12+; Libre Caslon Display is served locally). It lives in the factory repo but must not import from `apps/` or `packages/`; it has its own pnpm root and lockfile.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` → http://localhost:5173
- Gate: `pnpm check` (typecheck, Vitest, Vite build). Run it before committing.
- Deploy: Netlify site `your-bag-on-a-tour-hole` builds from base directory `projects/your-bag-on-a-tour-hole` on every push to `main` that touches it.

## Layout

- `src/holes.ts`: real PGA and Korn Ferry Tour hole definitions (par, yardage, fairway corridor, water/bunker polygons, green contour, pin, layup targets) and pure geometry helpers (`surfaceAt()`). No DOM.
- `src/bag.ts`: club model, amateur presets, PGA/Korn Ferry Tour pro baselines, Stock Yardage v1 JSON importer, SkyTrak CSV importer, and URL hash state encode/decode. No DOM.
- `src/sim.ts`: deterministic seeded Mulberry32 PRNG, 100-play shot-by-shot Monte Carlo hole simulator, Broadie-style expected strokes baseline, and tee-to-green Strokes Gained separation breakdown. No DOM.
- `src/map.ts`: animated SVG shot overlays on illustrated courses in public/. The 1000-unit viewBox uses src/projection.ts for landmarks and shots.
- `src/main.ts`: interactive Tour Flight UI (hole selector, pro baseline toggle, shot filter, re-sim, share link, inline bag editor, and local JSON/CSV file import).
- `src/style.css`: Tour Flight responsive course, score and dialog layouts.
- `public/og.png`: social preview card (1200x630) illustrating the default Simmons Bank simulation.

## Rules

- Local-only. No backend, analytics, or external API calls; imported files stay in the browser.
- Keep hole geometry, importers, and simulation math pure with Vitest coverage.
- Preserve mobile usability at 390px with zero page-level horizontal overflow.
- Commit convention: `feat(your-bag-on-a-tour-hole): ...` / `fix(your-bag-on-a-tour-hole): ...`.
