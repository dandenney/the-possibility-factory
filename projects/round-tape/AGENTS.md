# AGENTS.md

`round-tape` is an offline-first static Vite + TypeScript PWA plus a local Node 22 wrap-up CLI (runtime dependencies are only the two Fontsource fonts). It lives in the factory repo but must not import from `apps/` or `packages/`; it has its own pnpm root and lockfile.

## Commands (run from this directory)

- Install: `pnpm install`
- Dev: `pnpm dev` → http://localhost:5173
- Gate: `pnpm check` (typecheck, Vitest, Vite build). Run it before committing.
- Local wrap-up CLI: `node --experimental-strip-types cli/wrap-up.ts <round-tape.zip> [--scorecard <file.csv|file.json>] [--out <dir>]`
- Deploy: Netlify site `round-tape` builds from base directory `projects/round-tape` on every push to `main` that touches it.

## Layout

- `src/types.ts`: shared schema (`round-tape/v1`), club list, miss tags, shot/round/scorecard/wrap-up types. No DOM.
- `src/parse.ts`: pure transcript/note parser extracting club, miss direction/contact, and yardage. No DOM.
- `src/zip.ts`: zero-dependency STORE-mode ZIP writer and reader (CRC32 + local/central headers). No DOM.
- `src/scorecard.ts`: Mad Caddie and generic scorecard CSV/JSON parser. No DOM.
- `src/wrapup.ts`: pure round analysis engine (hole-by-hole timeline, club miss matrix, blow-up hole tax, next GOLFTEC session focus, `dandenney.com/golf` `Round` snippet). No DOM.
- `src/report.ts`: pure HTML (`report.html`) and Markdown (`round.md`) report generators shared by the CLI and browser preview. No DOM.
- `src/demo.ts`: realistic 9-hole Harpeth Valley sample round for instant exploration.
- `src/db.ts`: IndexedDB persistence for rounds, clips and legacy audio.
- `src/capture.ts`: Video file extensions and optional GPS.
- `src/journal.ts`: Round creation and sizing, shot numbering, text notes and tag corrections.
- `src/main.ts` & `src/style.css`: Pin High mobile journal. Use native keyboard dictation for text notes.
- `public/manifest.webmanifest`, `public/sw.js`, `public/icon.svg`: PWA manifest, offline service worker, and app icon.
- `public/og.png`: social preview card (1200×630) rendered from the app.
- `cli/wrap-up.ts`: local Node 22 CLI that reads a Round Tape `.zip` + optional scorecard and writes `report.html`, `round.md`, `round.json`, and extracted `media/`.

## Rules

- Local-only. Never add analytics, hosted model calls, or paid API calls.
- Keep `src/parse.ts`, `src/zip.ts`, `src/scorecard.ts`, `src/wrapup.ts`, and `src/report.ts` pure (no DOM) with Vitest coverage.
- Preserve mobile usability at 390px with zero horizontal overflow and touch targets ≥ 44px.
- Commit convention: `feat(round-tape): ...` / `fix(round-tape): ...` / `chore(round-tape): ...`.
