# Your Bag on a Tour Hole: Amateur vs. Tour Pro Dispersion Simulator

Idea #205 from the factory board (origin: manual, shortlisted by Dan).

## Pitch

Drop your real carry distances and green-box spread onto a real PGA or Korn Ferry Tour hole and simulate 100 plays side by side against a tour pro's dispersion to see exactly where the strokes separate.

## Why now

Born while watching Korn Ferry Tour videos. Broadcasts throw out 470-yard par 4s and Strokes Gained without translating what they mean for an everyday golfer's bag. Imports Stock Yardage JSON or SkyTrak CSVs, overlays both landing clouds on the hole map, and breaks down tee-to-green stroke gaps.

## Sparked by

- [Ball Flight on dandenney.com](https://dandenney.com/golf)
- [Stock Yardage](https://stock-yardage.netlify.app)

## Scope for v0.1

- Static Vite + TypeScript app with the dark Ball Flight launch-monitor look from dandenney.com/golf, zero backend, and mobile-first layout at 390px.
- Six real PGA and Korn Ferry Tour holes (including a 470-yard Korn Ferry par 4, TPC Sawgrass #18 and #17, Victoria National #18, TPC Scottsdale #15, and Pebble Beach #8) with accurate fairway corridors, water hazards, bunkers, and green geometry.
- Built-in amateur bag presets (25-hdcp, 18-hdcp, 10-hdcp), inline editing of per-club carry and ± green-box spread, plus local import of Stock Yardage v1 JSON and SkyTrak session CSVs.
- Deterministic seeded 100-play Monte Carlo simulator playing both bags shot-by-shot from tee to green against a PGA Tour or Korn Ferry Tour pro baseline.
- Top-down SVG hole map overlaying both 100-play landing clouds, green-box spread zones, sample tracer arcs, and shot filters (tee, approach, all).
- Tee-to-green stroke separation breakdown (Off the Tee, Approach, Around the Green, Putting), score distribution, GIR/Fairway/Penalty rates, and shareable URL hash with seed.
