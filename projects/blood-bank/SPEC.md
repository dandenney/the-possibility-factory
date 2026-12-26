# Blood Bank: Curated Ecosystem Directory for the Blood Language

Idea #216 from the factory board (origin: manual, pitched by Dan).

## Pitch

A curated, Git-backed ecosystem directory for projects, demos, simulations, and ports built with the Blood programming language. Structured like a high-density developer catalog (`skills.sh`-style scannability) but ranked by **featured, newest, and category**—never installs—with every specimen explaining **what it demonstrates about Blood**.

## Why now

Anomaly just open-sourced Blood (v0.0.19 through v0.0.23 in a single week), and builders are shipping native GPU apps, tiny coding agents, WASM simulations, and zero-unsafe ports every day. A human-reviewed, Git-backed specimen ledger gives the early ecosystem a canonical index focused on what each project actually proves about the language.

## Sparked by

- [anomalyco/blood](https://github.com/anomalyco/blood)
- [Blood v0.0.23 release](https://github.com/anomalyco/blood/releases/tag/v0.0.23)

## Entry Schema

Each project lives as one Markdown file in `src/content/entries/<slug>.md` validated by Astro Content Collections and Vitest:

- `title`: Project or demo name
- `slug` (filename): URL-safe identifier
- `specimen`: Ledger code (`BB-001`, `BB-002`, ...)
- `creator`: Author name or handle
- `creatorUrl`: Profile or organization URL
- `repo`: Source repository URL
- `demo`: Optional live demo / homepage URL
- `xPost`: Optional original X discovery post URL
- `media`: Optional screenshot or video URL (plus `mediaAlt`)
- `category`: One of `Desktop Apps`, `AI & Agents`, `Ports & CLIs`, `Graphics & WASM`, `Simulations`, `Libraries & Tooling`
- `status`: `Active` | `Demo` | `Experimental`
- `featured`: Boolean editorial spotlight flag
- `addedAt`: `YYYY-MM-DD` discovery date
- `bloodVersion`: Optional Blood compiler version noted by the project (e.g. `0.0.20`)
- `metric`: Optional short concrete figure (e.g. `214 KB binary`, `62 ms schema open`, `1M droplets`)
- `summary`: Concise 1-sentence description of what the project is
- `demonstrates`: Concrete explanation of **what it demonstrates about Blood** (the core editorial value)
- `tags`: Short technical keywords (`wasm`, `gpu-ui`, `mcp`, `zero-unsafe`, etc.)

## Features

1. **Specimen Ledger Directory (`/`)**:
   - Rank modes: **Featured**, **Newest**, **By Category** (no install counts).
   - Category filter strip and instant keyboard-accessible search (`/` to focus) across project names, creators, tags, and `demonstrates` text.
   - Direct links to repository, live demo, X discovery post, and dedicated specimen page.
2. **Individual Specimen Pages (`/entry/<slug>`)**:
   - Canonical shareable page per project with full metadata, visual preview/media frame, extended Markdown notes, and links.
3. **Machine-Readable Index (`/entries.json`)**:
   - Static JSON feed emitted at build time so daily scout scripts (like Hermes's 8:00 AM Pacific scout) can deduplicate existing entries by repo URL or slug without scraping HTML.
4. **Human-Reviewed Git Workflow**:
   - New entries are added as single `.md` files in `src/content/entries/`, checked by `pnpm check` (schema, unique specimen IDs, unique repo URLs, valid links), and deployed statically on Netlify.
