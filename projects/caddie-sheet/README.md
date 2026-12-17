# Pre-Round Caddie Sheet

Pick any golf course you are about to play, pair it with your real club carry distances from Stock Yardage, and generate a live hole-by-hole gameplan with recommended tees, plays-like yardages, hazard carries, approach clubs, and green-slope miss sides.

Live: https://caddie-sheet.netlify.app

- Imports Stock Yardage v1 JSON exports directly, or starts with editable Dan and Misty bag presets stored locally on your device.
- Fetches course details, tee sets, scorecards, lidar hole elevation, hazards, and green slopes live via a server-side GolfKit proxy with transparent per-session cost tracking and zero stored course data.
- Includes a full synthetic 18-hole sample course so you can test club recommendations, bag edits, and print layout immediately without spending API credits.
- Designed for 390px phone screens on the first tee and includes a clean print stylesheet for a pocket yardage card.

## Develop

```sh
pnpm install
pnpm dev              # http://localhost:5173 (set GOLFKIT_API_KEY in env for live courses)
pnpm check            # typecheck, Vitest, Vite build
```
