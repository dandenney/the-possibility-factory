# Golf Events Map: Regional Golf & PGA Certification Events

Manual build requested by Dan for discovering drivable regional golf events and importing picks into Side by Side.

## Pitch

A map and filterable calendar of drivable golf events within reach of Nashville (defaulting to a 3-hour drive, expandable up to 6 hours) — covering PGA Playing Ability Tests (PATs), PGA Associate and coaching workshops, regional PGA shows, and pro tour stops, with one-tap export into Side by Side's Upcoming list and a public JSON feed.

## Why now

Dan and Misty are getting into golf and Misty is exploring working in golf and pursuing PGA certification for instruction. Events that matter — PATs across nearby PGA sections, Associate workshops, the Tennessee PGA Show, and regional tour stops to volunteer or network at — are scattered across PGA.org, section calendars, and tour schedules. Pulling them into one drivable map and JSON feed makes it easy to spot what's coming up and save picks straight into Side by Side.

## Sparked by

- [PGA.org Events Directory](https://events.pga.org/search)
- [Tennessee PGA Section](https://tennpga.com/)
- [Alabama-NW Florida PGA Section](https://alabamanwfloridapga.com/)
- [Tennessee Golf Association](https://tngolf.org/play/tournaments-events)
- [ESPN Golf Schedules (PGA, Korn Ferry, LPGA, Champions)](https://www.espn.com/golf/schedule)

## Scope for v0.1

- Scripted sweep (`pnpm data:events`) pulling upcoming events from PGA.org's live directory (PATs, Education, Championships), regional PGA section WordPress/Tribe calendars (Tennessee, Alabama-NW Florida, Georgia) plus TennPGA show/PAT pages, and ESPN 2027 pro tour schedules (PGA Tour, Korn Ferry Tour, LPGA, PGA Tour Champions) into `public/data/events.json`.
- Default 3-hour drive filter from Nashville, TN (calibrated straight-line drive estimate), with drive-time selector (1.5h / 2h / 3h / 4h / 6h), city/ZIP search or device location, and an optional toggle for online PGA Education seminars.
- Category filters with counts: Playing Ability Tests (PAT), PGA Education & Workshops, Section & Shows, and Pro Tours.
- Interactive Leaflet map with drive-radius ring, category markers, and popups showing venue, drive time, registration deadline/open spots, official link, and an "Add to Side by Side" button.
- Chronological sidebar list grouped by month with one-tap "Add to Side by Side" deep-links (`https://side-by-side-two.vercel.app/?addEvent=1&...`).
- CORS-enabled static `/data/events.json` feed consumed directly by Side by Side's `/golf` Events view.
- Light paper layout, one fairway-green accent, mobile-first sidebar under the map on phones.

## Out of scope

- Live registration or seat booking inside this app (always links to the official PGA/tour registration page).
- Hand-entered rumors or unverified dates (every event comes from a fetched source).
- Automatic background scraping without running `pnpm data:events`.
