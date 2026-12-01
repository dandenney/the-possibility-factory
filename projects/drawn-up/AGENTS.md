# AGENTS.md

`drawn-up` is a static Vite + TypeScript page (Node 22.18+, no runtime dependencies). It lives in the factory repo
but must not import from `apps/` or `packages/`; it has its own pnpm root and lockfile.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` → http://localhost:5173 (the standalone `/diagrams/*` files only exist in `pnpm build` output)
- Gate: `pnpm check` (typecheck, Vitest, Vite build). Run it before committing.
- Redraw the diagram-design pages: `node scripts/draw.ts`, then from a diagram-design checkout run
  `python3 skills/diagram-design/scripts/self_check.py` and `verify_geometry.py` on each `src/diagrams/*.html`.
- Re-render Mermaid: `pnpm mermaid` (mermaid-cli 11.12 via `pnpm dlx`, needs a local Chrome). Offline only.
- Deploy: Netlify site `drawn-up` builds from base directory `projects/drawn-up` on every push to `main` that touches it.

## Layout

- `scripts/draw.ts`: writes every `src/diagrams/<slug>.html`. Side by Side's tokens (OKLCH, converted to hex) and
  all coordinates live here; edit this, not the generated HTML.
- `src/diagrams/<slug>.mmd`: the plain Mermaid version. `public/mermaid/<slug>.svg`: its pre-rendered output.
- `src/diagrams.ts`: order, titles and the "what Mermaid loses" notes. `src/svg.ts`: pulls the SVG out of each
  page and prefixes its ids so markers don't collide when six share one page. `src/main.ts`: UI wiring.
- `vite.config.ts` copies `src/diagrams/*` to `dist/diagrams/` so each diagram has a standalone URL.
- `public/og.png`: social preview, rendered from the live site.

## Rules

- Every fact in a diagram comes from the side-by-side repo (CONTEXT.md, ADRs, migrations, `src/`, git log). Keep
  both versions of a diagram saying the same thing; the comparison is about drawing, not content.
- Follow diagram-design's rules: 4px grid, arrows before nodes, one or two accent elements, `role="img"` with
  `<title>` and `<desc>`, under 9 nodes and 12 arrows. New diagrams need a `.mmd`, a rendered SVG and an entry in
  `src/diagrams.ts`; the Vitest suite checks all three.
- Mermaid stays on the default theme with no hand edits.
- Commit convention: `feat(drawn-up): ...` / `fix(drawn-up): ...`.
