# AGENTS.md

`blood-bank` is a standalone static Astro site (Node 22.12+). It lives in `projects/blood-bank` inside the factory repo, has its own pnpm root (`pnpm-workspace.yaml`) and lockfile, and must not import from `apps/` or `packages/`.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` → http://localhost:4321
- Gate: `pnpm check` (runs `astro check`, Vitest validation suite, and static `astro build`). Run it before committing.
- Build: `pnpm build` → static output in `dist/` (including `dist/entries.json`)
- Deploy: Netlify site `blood-bank` builds from base directory `projects/blood-bank` on push to `main`.

## Layout

- `src/content.config.ts`: Astro Content Collection Zod schema for `entries`.
- `src/content/entries/*.md`: Git-backed specimen entries (one Markdown file per project).
- `src/lib/catalog.ts`: Shared category order, sorting helpers (`featured`, `newest`, `category`), and validation helpers.
- `src/lib/catalog.test.ts`: Vitest suite validating every entry file on disk (frontmatter schema, unique specimen IDs, unique slugs, valid URLs).
- `src/pages/index.astro`: Main specimen ledger directory with client-side sort, category filter, and instant search.
- `src/pages/entry/[slug].astro`: Static detail page for each specimen.
- `src/pages/entries.json.ts`: Static JSON index built to `/entries.json` for deduplication by automated scouts.
- `src/styles/global.css`: Light archival paper design system (OKLCH tokens, one crimson accent, zero CSS framework dependencies).
- `public/og.png`: Social preview card rendered from the live site.

## Adding an Entry (Human Review / Daily Scout)

1. Check `/entries.json` (or `src/content/entries/`) to confirm the repository is not already listed.
2. Create `src/content/entries/<slug>.md` with the next sequential `specimen: "BB-XXX"` ID and verified links.
3. Keep `demonstrates` specific to Blood (e.g., `wasm32`, `needs`/`provide` effects, `pkg/ui`, binary size, zero `unsafe`) rather than generic hype.
4. Run `pnpm check` and commit: `feat(blood-bank): add <project-name>`.
