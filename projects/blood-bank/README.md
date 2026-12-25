# Blood Bank

A curated, Git-backed ecosystem directory for projects, demos, simulations, and ports built with the Blood programming language. Browse by featured, newest, or category—never install counts—with every entry calling out what it actually demonstrates about Blood.

Live: https://blood-bank-lang.netlify.app

- Built as a standalone static Astro site with Git-backed Markdown entries in `src/content/entries/` validated by Zod and Vitest.
- Every specimen tracks the project, creator, repository, live demo, original X discovery post, status, Blood version, and what it proves about the language.
- Emits a static `/entries.json` index at build time so daily project scouts can deduplicate candidates cleanly before human review.
- Light archival specimen-ledger aesthetic with instant client-side search, category filters, and dedicated `/entry/<slug>` pages.
