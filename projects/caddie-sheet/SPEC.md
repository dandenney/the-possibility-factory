# Pre-Round Caddie Sheet: Live Hole-by-Hole Gameplan from Your Stock Yardage

Idea #212 from the factory board (origin: manual, shortlisted by Dan).

## Pitch

Pick any course you and Misty are about to play, pair it with your real Stock Yardage carries, and generate a live hole-by-hole gameplan: recommended tees, hazard carries, layup targets, plays-like elevation, and green slopes (~$0.05–$0.15/round via GolfKit, no stored course data).

## Why now

GolfKit just launched a pay-per-call REST and MCP golf API (30,000+ courses, 18,000 mapped holes, 11,000+ lidar elevation and 3D green surveys) with no subscription. Combined with Stock Yardage's v1 JSON export, we can turn Dan and Misty's real carry numbers into a tailored caddie card before every round — while strictly honoring GolfKit's real-time-display-only, no-storage data terms.

## Sparked by

- [GolfKit: 69-tool Golf API & MCP server by Grassy](https://golfkit.dev/docs)

## Scope for v0.1

- Ball Flight dark UI (matching `stock-yardage` and `dandenney.com/golf`) plus a clean `@media print` pocket yardage card layout.
- Player bag profiles for Dan and Misty: editable carry distances, handicap index, gender (for tee recommendations), and one-tap Stock Yardage v1 JSON import.
- Live GolfKit integration via a thin Netlify Function (`/api/golfkit`) that keeps `GOLFKIT_API_KEY` server-side, fetches courses, tees, scorecards, hole coverage, lidar elevation, hazards, and green slopes on demand, never persists GolfKit responses, and shows exact per-session API cost in cents.
- Deterministic hole-by-hole strategy engine: plays-like yardage (altitude + elevation), club selection off the tee and approach, hazard carry/avoidance warnings, miss-side guidance from green slopes, and round-level club frequency summary.
- Synthetic sample course mode ("Cumberland Creek (Sample)") so the app works immediately with zero API calls when previewing or when `GOLFKIT_API_KEY` is not configured.
