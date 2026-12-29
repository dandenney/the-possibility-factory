# Short Course Finder

Search any city or pan the map to find Par 3 and Executive golf courses in real time. Short Course Finder queries GolfKit live, inspects hole-by-hole par and measured yardage so unrated par-3 courses show up accurately, and plots every short course alongside a filterable list and your personal Want to Play / Played tracker.

- Uses GolfKit `list_holes` rather than tee sets alone, so unrated par-3 courses without USGA slopes still appear with accurate hole counts, par, and yardage ranges.
- Never stores GolfKit course data locally; only your own Want to Play / Played status is saved by `courseId`.
- Shows exact per-session GolfKit API spend and includes a zero-cost synthetic Demo Mode.
- Course data from [GolfKit](https://golfkit.dev) (live, not persisted). Map tiles © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Develop

```sh
pnpm install
GOLFKIT_API_KEY=gk_live_... pnpm dev
pnpm check            # typecheck, tests, build
```
