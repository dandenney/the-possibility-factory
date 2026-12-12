# AGENTS.md

`hidden-prompt-hunter` is a static Vite + TypeScript app (Node 22.12+, zero runtime dependencies). It lives in the factory repo but must not import from `apps/` or `packages/`; it has its own pnpm root and lockfile.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` → http://localhost:5173
- Gate: `pnpm check` (typecheck, Vitest, Vite build). Run it before committing.
- Deploy: Netlify site `hidden-prompt-hunter` builds from base directory `projects/hidden-prompt-hunter` on every push to `main` that touches it.

## Layout

- `src/detect.ts`: Pure HTML/text hidden-prompt detector, channel classifiers, instruction pattern rules, manipulation score (0–100) and tiers, zero-width Unicode decoder, and source-highlight range builder. No DOM.
- `src/detect.test.ts`: Vitest unit tests covering all hiding channels, instruction patterns, scoring tiers, samples, share links, and bookmarklet generation.
- `src/bookmarklet.ts`: Generates the self-contained `javascript:` bookmarklet and copyable browser-console scanner for live pages (using live DOM + `getComputedStyle`).
- `src/samples.ts`: Built-in sample HTML documents (Help Center, Resume, Product Page, Clean Article).
- `src/share.ts`: Shareable report URLs (`?s=&h=&u=` and optional `#r=` compressed report payload from the bookmarklet or inspector).
- `src/card.ts`: 1200×630 canvas manipulation score card renderer.
- `src/main.ts` / `src/style.css` / `index.html`: Light-paper UI and interactive wiring.
- `public/og.png`: Social preview card (1200×630) rendered from the live site.

## Rules

- Keep zero runtime dependencies. Nothing pasted or scanned ever leaves the browser unless the user chooses to share a link.
- Keep detection logic pure and testable in `src/detect.ts` with Vitest coverage in `src/detect.test.ts`.
- Preserve mobile usability at 390px with zero horizontal overflow.
- Commit convention: `feat(hidden-prompt-hunter): ...` / `fix(hidden-prompt-hunter): ...`.
