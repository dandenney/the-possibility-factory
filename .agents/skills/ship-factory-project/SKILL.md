---
name: ship-factory-project
description: End-to-end checklist for shipping a Possibility Factory idea ("ship #N") from SPEC.md through Netlify deploy, Turso status update, and dandenney.com/factory sync.
---

# Ship a Possibility Factory Project

Use this skill when building and shipping an idea (`ship #N`) in `dandenney/the-possibility-factory`.

## Build checklist

1. Create a self-contained project under `projects/<slug>/` (never import from `apps/` or `packages/`):
   - Include `SPEC.md`, `AGENTS.md`, and `README.md` (no markdown links in the README intro paragraph; it renders as plain text on `dandenney.com/factory`).
   - Make the UI mobile-friendly with `<meta property="og:image">` and a committed `public/og.png` rendered from the live site.
   - Match the aesthetic: light paper, one accent, thin underlines for general tools/toys; dark Ball Flight styling for golf tools.
   - If the project needs LLM output, pre-generate offline and commit the data—public sites never call hosted models at runtime.
2. Deploy live (typically Netlify) and verify the production URL loads cleanly.
3. Mark the idea shipped in the production Turso database (mint a short-lived token via the Turso API; do not store long-lived DB tokens).
4. Sync to `dandenney.com/factory`:
   ```bash
   gh workflow run sync-factory.yml -R dandenney/dandenney.com-astro
   ```
   Then verify `https://dandenney.com/factory/<slug>/`.

## Verification gotcha

In non-interactive shells where `node`/`pnpm` are not on `PATH` (`source ~/.nvm/nvm.sh`), the git pre-commit hook can silently pass. Always run `diffrails` explicitly after committing:

```bash
source ~/.nvm/nvm.sh
node projects/git-diff-guardrails/src/cli.ts check --base HEAD~1
```

## Launch videos (optional)

If creating a `/brag` launch video, commit only `media/<slug>.mp4` and its `.jpg` poster linked from the README; keep `brag-output/` gitignored.
