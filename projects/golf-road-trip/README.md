# Golf Road Trip

Put in where you're starting, where you're ending (or home again for a long weekend), how many days you have and how long you'll drive each day. Golf Road Trip shows every bookable course you can reach, judged on its shortest tees and slope rather than the headline yardage, then lets you plan the days yourself or pick the best-scoring set that fits your driving.

Live: https://golf-road-trip.netlify.app

- Only courses labeled private or military are left out, so semi-private and resort courses with public tee times stay in.
- Every tee's yardage and slope is one tap away; the score is a guide, not a cutoff.
- Plans share as a link, with drive times from OSRM.
- Course and tee data from [OpenGolfAPI](https://opengolfapi.org) (© OpenStreetMap contributors, ODbL 1.0).

## Develop

```sh
pnpm install
pnpm dev
pnpm check            # typecheck, tests, build
pnpm data:courses     # rebuild public/data/courses.json from the OpenGolfAPI bulk file
pnpm data:tees        # pre-fetch tees for the seed trips (resumable; OPENGOLFAPI_KEY raises the 500/day limit)
pnpm data:extras      # pre-fetch water/bunker counts, ratings and best months for courses in tees.json (resumable)
```
