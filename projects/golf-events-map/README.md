# Golf Events Map

A regional map and filterable calendar of drivable golf events around Nashville (or any city), covering PGA Playing Ability Tests, PGA Associate and coaching workshops, regional PGA shows, and pro tour stops, with one-tap import into Side by Side and a public JSON feed.

Live: https://golf-events-map.netlify.app

- Defaults to a 3-hour drive from Nashville, TN, with controls for 1.5 to 6 hours, custom city or device location, and an optional toggle for online PGA Education seminars.
- Sweeps live public sources (PGA.org events directory, regional PGA section calendars, TennPGA show/PAT pages, and ESPN 2027 PGA/Korn Ferry/LPGA/Champions schedules) into `public/data/events.json`.
- Every event card and map popup links directly to official registration and includes an "Add to Side by Side" button that pre-fills Side by Side's Upcoming sheet.
- Serves `/data/events.json` with CORS enabled so Side by Side's Golf section can browse and import events in-app.
