# Golf Road Trip: Beginner-Friendly Courses Between Here and There

Idea #198 from the factory board (origin: manual, shortlisted by Dan).

## Pitch

Put in a start, an end (or the same as start for a Nashville long weekend), number of days, max driving hours per day
and rounds per day. See every playable public course you can reach within your daily driving hours, each with its
shortest tees, slope and a beginner-friendly score, then plan the days yourself or let it pick.

## Why now

Dan and Misty are driving from St. Petersburg, FL to Martinsville, VA and want the trip to be about golf, not golf
squeezed into a drive. They play 2,200 yards at Harpeth Valley (18 holes, par 27) and don't yet know how long a
course they can handle, so they want to see every tee's numbers and judge for themselves. A ChatGPT route skipped
the reasoning, and a planner that filters on "public" or the headline yardage drops Longleaf Golf Family Club, the
best match found: it's labeled Semi-Private at 6,684 yards, but has full-round Right Start tees at 2,423.

## Sparked by

- [OpenGolfAPI](https://opengolfapi.org) course and tee data (ODbL)
- [Longleaf Golf Family Club](http://www.longleafgfc.com) as the acceptance test
- [Ball Flight on dandenney.com](https://dandenney.com/golf)

## Scope for v0.1

- Trip form: start, end or "back to start", golf days, rounds a day, driving hours a day. Shareable URL with the plan.
- Reachable courses: any course where start → course → end fits inside days × hours a day of driving (an oval
  around the route for A→B, a circle for a weekend from home), estimated from straight-line distance.
- Course list: only courses labeled private or military are dropped. Every course shows its label, holes, par,
  shortest tee, next tee back, slope, all tees on demand, and links to GolfNow and its own site.
- Beginner score (0–100): 60 for the shortest full-round tee (2,200 yards full, 6,000 none, 9-hole courses doubled),
  25 for that tee's slope (55 full, 130 none), 15 for tees to step back to under 4,500. No yardage cutoff.
- Courses with no tee data stay listed as unscored.
- Tees ship pre-fetched for the St. Pete → Martinsville and Nashville weekend trips; the rest are looked up from
  OpenGolfAPI in the browser, closest to the drive first, and cached.
- Plan it yourself: add courses from the list or map; they're ordered along the trip and packed into days, with
  real OSRM drive times and warnings when a day or the trip runs over.
- Pick for me: fills days × rounds with the best total score that fits, trading 2 points per hour of driving, and
  says why the next-best courses were left out.
- Worth-a-look extras on each row (not scored): mapped water features and bunkers, star rating where OpenGolfAPI has one (rare), best months from climate normals, and a Photos search link.
- Not in v0.1: prices, real GolfNow availability, reliable ratings, course descriptions, affiliate links, OpenGolf ID sign-in.
