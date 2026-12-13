# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: static Vite + TypeScript PWA with self-hosted Fontsource fonts (`@fontsource/space-grotesk`, `@fontsource/ibm-plex-mono`), IndexedDB, service worker, and a zero-dependency Node 22 TypeScript local CLI (`cli/wrap-up.ts`), matching the Ball Flight golf projects in `projects/`.

## Users

Golfers walking or riding a round (inferred: Dan and everyday 10–30 handicap golfers working on their game with launch-monitor sessions like GOLFTEC) who want to remember what actually happened on every full shot without fumbling with a clunky scorecard app mid-round.

## Product Purpose

Capture 3-second voice notes and occasional short video clips after full shots (skipping putts) completely offline on the course, auto-tagged with hole, shot number, timestamp, and optional GPS, then export a single `.zip` to turn into a hole-by-hole round story, club miss breakdown, blow-up hole tax, and next practice session focus.

## Positioning

Unlike GPS/stat-tracking golf apps that demand 10 taps per shot and slow down pace of play, Round Tape reduces on-course capture to one giant thumb button and keeps all audio, video, and post-round analysis 100% local with zero subscriptions or hosted API calls.

## Operating Context

- On the course: iPhone or Android in bright sunlight or shade, one-handed between shots, often with spotty or no cell signal, installed via HTTPS Add to Home Screen.
- After the round: desktop terminal running `cli/wrap-up.ts` on the exported `.zip` alongside a Mad Caddie or scorecard CSV/JSON export to produce an HTML report and `dandenney.com/golf` entry.

## Capabilities and Constraints

- Offline-first PWA: service worker caches the app shell; IndexedDB stores rounds and media blobs locally.
- Zero hosted API calls, zero analytics, zero runtime cloud dependencies.
- iOS Safari `MediaRecorder` compatibility (`audio/mp4` fallback) and native camera video capture (`capture="environment"`).
- Must work as a standalone shareable demo on desktop/mobile via a built-in realistic sample round.

## Brand Commitments

- Ball Flight dark bay identity matching `dandenney.com/golf`, `stock-yardage`, and `your-bag-on-a-tour-hole` (explicitly requested by Dan in idea #206).
- Tracer chartreuse (`--tracer`) for active capture / pure strikes, cool cyan (`--cool`) for video / telemetry, amber (`--miss`) for misses and blow-up hole tax.

## Product Principles

- One-thumb capture above the fold: hole counter and giant voice button are immediately reachable without scrolling.
- Never block the swing: GPS is optional and non-blocking; club and miss tags are optional and auto-parsed from notes when possible.
- Own your tape: every round exports as a plain, readable `.zip` (`manifest.json` + `media/`).
- Honest telemetry: wrap-up insights come strictly from the recorded shots and scorecard numbers, never fabricated advice.

## Accessibility & Inclusion

WCAG AA contrast on the dark bay, visible `:focus-visible` rings, `prefers-reduced-motion` honored, touch targets ≥ 44px on mobile (giant capture button ≥ 120px), safe-area insets for notched phones, and zero horizontal scroll at 390px.
