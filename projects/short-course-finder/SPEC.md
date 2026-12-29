# Short Course Finder: Live Par 3 & Executive Course Lookup

## Pitch

Search any city or map area to find Par 3 and Executive golf courses in real time. Instead of relying on sparse static OpenStreetMap exports, Short Course Finder queries GolfKit live, inspects each course's hole-by-hole par and measured yardages via `list_holes`, and plots every Par 3 and Executive course on an interactive map alongside a filterable list.

## Why now

Dan wants to focus on playing Par 3 and Executive courses for a while. Static OpenGolfAPI exports miss Harpeth Valley Golf Center and most short courses around Nashville. GolfKit covers 30,000+ courses and returns measured hole-by-hole par and yardage even for unrated par-3 courses that have no USGA tee sets, at roughly 2–4 cents per area scan.

## Scope for v0.1

- Live area search via a thin Netlify Function (`/api/golfkit`) that keeps `GOLFKIT_API_KEY` server-side and sets `Cache-Control: private, no-store`.
- Combines nearby `public`, `par 3`, and `executive` GolfKit `search_courses` calls, deduplicates courses, drops private-only clubs, and calls `list_holes` on courses with mapped hole geometry.
- Classifies each course from its hole data:
  - **Par 3**: average par <= 3.12 or >= 85% par-3 holes.
  - **Executive**: average par <= 3.72 (e.g. 9-hole par 33 / 18-hole par 67), or average par <= 3.80 with average hole length <= 285 yards (short 9-hole par 34).
  - **Likely Short**: unmapped courses whose name signals Par 3, Executive, Pitch & Putt, Short Course, or Little Course.
  - **Regulation**: everything longer (hidden by default, toggleable).
- Interactive Leaflet map (dark Ball Flight theme) with color-coded pins, click-to-highlight, and "Search this area" after panning.
- Course cards showing classification badge, distance, hole count, total par, total yardage, shortest–longest hole range, compact hole-by-hole par strip, and links to Grassy, GolfNow search, and Google Maps.
- Local personal list (`Want to play` / `Played`) stored strictly by `courseId` in `localStorage` (honoring GolfKit's terms: never persisting GolfKit course data).
- Transparent per-session GolfKit API cost counter and zero-cost synthetic demo mode when previewing without a live key.
