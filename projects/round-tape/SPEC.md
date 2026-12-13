# Pin High

The current flow uses typed or dictated text as the primary shot record. Video is optional. See [README](README.md) for the updated workflow. The original Round Tape concept below documents the initial draft.

## Original brief

Idea #206 from the factory board (origin: manual, shortlisted by Dan).

## Pitch

An offline-first on-course PWA with one giant voice-note button, a quick video button, and a hole counter that auto-tags every shot with hole, timestamp, and optional GPS. Export a zip after the round, pair it with a Mad Caddie or scorecard export, and run a local wrap-up tool to produce a full hole-by-hole round story and club miss breakdown.

## Why now

Capture: dead-simple offline PWA (Ball Flight dark look, IndexedDB + service worker, HTTPS on Netlify for iOS mic/camera + Add to Home Screen) so Dan can say a 3-second note after each full shot (skipping putts) plus occasional short video clips without breaking rhythm. Wrap-up: starts as a local CLI tool using existing subscriptions (no hosted API cost), pairing the exported round zip with a Mad Caddie / scorecard export to generate a local HTML round report and structured data/Markdown for dandenney.com/golf (hole-by-hole timeline with video moments, miss patterns by club, blow-up hole tax, and next GOLFTEC session focus). Can later be promoted to a standalone Factory toy.

## Sparked by

- Manual idea from Dan's Ball Flight (`/golf`) on-course workflow.

## Scope for v0.1

- Offline-first static Vite + TypeScript PWA with Ball Flight dark bay styling (`dandenney.com/golf` palette and Space Grotesk + IBM Plex Mono), `manifest.webmanifest` for iOS Add to Home Screen, and a cache-first service worker (`public/sw.js`).
- IndexedDB storage (`src/db.ts`) persisting rounds and raw audio/video blobs on-device so nothing is lost when the phone locks or loses cell service mid-round.
- Thumb-first capture deck: hole counter (`1–18`, `−`/`+` steppers, par selector), optional non-blocking GPS tagger, one giant voice-note button (`MediaRecorder` with iOS `audio/mp4` + Chrome `audio/webm` fallback and optional Web Speech live transcript), quick video button (`<input type="file" accept="video/*" capture="environment">`), and optional quick club/miss chip tagging.
- Pure transcript parser (`src/parse.ts`) that extracts club, miss direction/contact, and yardage from spoken or typed shot notes.
- Zero-dependency STORE-mode ZIP writer/reader (`src/zip.ts`) exporting `round-tape-<date>-<course>.zip` containing `manifest.json`, `media/` clips, and a `README.txt` with the exact wrap-up command.
- In-browser Wrap-Up view + realistic 9-hole Harpeth Valley demo round so visitors can explore the full experience immediately without recording first.
- Local Node 22 CLI (`cli/wrap-up.ts`) that pairs an exported `.zip` with an optional Mad Caddie or generic scorecard CSV/JSON to generate a self-contained Ball Flight `report.html`, `round.md`, and `round.json` (including a ready-to-paste `dandenney.com/golf` `Round` snippet) with hole-by-hole timeline, miss patterns by club, blow-up hole tax, and next GOLFTEC session focus.
- Mobile-first (zero horizontal scroll at 390px) and `public/og.png` rendered from the live site.
