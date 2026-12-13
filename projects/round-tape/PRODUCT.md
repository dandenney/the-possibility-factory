# Product

<!-- impeccable:product-schema 1 -->

## Register

product

## Platform

web

## Stack

Static Vite + TypeScript PWA with self-hosted Fontsource fonts (`@fontsource-variable/fraunces`, `@fontsource/ibm-plex-mono`), IndexedDB, service worker, and a zero-dependency Node 22 TypeScript local CLI (`cli/wrap-up.ts`), matching the Ball Flight golf projects in `projects/`.

## Users

Golfers walking or riding a round (inferred: Dan and everyday 10–30 handicap golfers working on their game with launch-monitor sessions like GOLFTEC) who want to remember what actually happened on every full shot without fumbling with a clunky scorecard app mid-round.

## Product Purpose

Capture brief dictated or typed text notes and occasional short video clips after full shots (skipping putts) completely offline on the course, auto-tagged with hole, shot number, timestamp, and optional GPS, then export a single `.zip` to turn into a hole-by-hole round story, club miss breakdown, blow-up hole tax, and next practice session focus.

## Positioning

Pin High opens straight to the current hole. The keyboard handles dictation. The app stores text, video and post-round analysis locally, with no accounts or hosted model calls.

## Operating Context

- On the course: iPhone or Android in bright sunlight or shade, one-handed between shots, often with spotty or no cell signal, installed via HTTPS Add to Home Screen.
- After the round: desktop terminal running `cli/wrap-up.ts` on the exported `.zip` alongside a Mad Caddie or scorecard CSV/JSON export to produce an HTML report and `dandenney.com/golf` entry.

## Capabilities and Constraints

- Offline-first PWA: service worker caches the app shell; IndexedDB stores rounds and media blobs locally.
- Zero hosted API calls, zero analytics, zero runtime cloud dependencies.
- Native keyboard input, playback of previous voice notes and native camera video capture (`capture="environment"`).
- Must work as a standalone shareable demo on desktop/mobile via a built-in realistic sample round.

## Brand Commitments

A printed golf landscape gives the on-course view its character. Warm paper, deep pine and a yellow note action stay legible in sunlight. Fraunces carries the wordmark and hole number. The controls use the system font.

## Product Principles

- Keep the note button within thumb reach and the current hole visible at a glance.
- Open the keyboard immediately. Keep a separate draft for each hole.
- Save text before waiting for GPS. Infer club, miss and yardage, with corrections available later.
- Keep setup and analysis out of the shot flow. Show the most recent saved entry for a quick check.
- Preserve old recordings, ZIP compatibility and local ownership of the data.

## Accessibility & Inclusion

Support reduced motion, visible keyboard focus, 44px minimum touch targets, safe areas and large input text. Check narrow screens with the keyboard open. Keep typing available when dictation is unavailable.
