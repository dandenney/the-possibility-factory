# Round Tape

An offline-first on-course golf shot journal with one giant voice-note button, a quick video button, and a hole counter that auto-tags every full shot with hole, timestamp, and optional GPS. After the round, export a single zip and run the local wrap-up CLI with a Mad Caddie or scorecard export to generate a hole-by-hole round story, club miss breakdown, blow-up hole tax, and next GOLFTEC session focus.

Live: https://round-tape.netlify.app

- Built as an installable PWA (IndexedDB + service worker) in the Ball Flight dark bay look so it works offline on the course via iOS Add to Home Screen.
- Tap the giant voice button for a 3-second note after each full shot (skipping putts) or tap Video for a quick clip; club, miss direction, and yardage are auto-parsed from transcripts or tapped via quick chips.
- Everything stays on your device. Export produces a plain `.zip` with `manifest.json` and `media/` clips — no accounts, no analytics, no hosted API calls.
- Load the built-in 9-hole Harpeth Valley demo round to inspect the timeline, club miss matrix, blow-up hole tax, and `dandenney.com/golf` export right in the browser.
- Local wrap-up CLI (`node --experimental-strip-types cli/wrap-up.ts <round.zip> [--scorecard <csv|json>]`) pairs your zip with a Mad Caddie or scorecard export to write `report.html`, `round.md`, and `round.json`.
