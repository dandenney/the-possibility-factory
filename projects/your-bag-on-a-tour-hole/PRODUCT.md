# Product

## Register

product

## Users

Everyday golfers (inferred: 10–25 handicap players who track real carry distances in Stock Yardage or on a SkyTrak launch monitor and watch PGA / Korn Ferry Tour broadcasts wondering what those holes would actually do to their own bag).

## Product Purpose

Translate tour-broadcast numbers (470-yard par 4s, Strokes Gained) into a concrete visual simulation of 100 plays with the user's real carry distances and green-box spread against a tour pro's dispersion on the same hole.

## Brand Personality

Precise, calm, launch-monitor. The same "Ball Flight" bay identity as dandenney.com/golf and Stock Yardage.

## Anti-references

Cartoonish golf scorecards, bright turf gradients, cluttered multi-color dashboards, and fake "honor system" handicap sliders disconnected from actual club yardages.

## Design Principles

- The hole map and overlaid landing clouds lead from the first viewport; controls stay tight and legible beside or below it.
- Tracer chartreuse (`--tracer`) is Your Bag; cool cyan (`--cool`) is the Tour Pro; amber (`--miss`) marks hazards, penalties, and contact misses.
- IBM Plex Mono with `tabular-nums` for every yardage, percentage, and stroke delta; Space Grotesk for prose and controls.
- Everything runs locally in the browser; imported JSON/CSV files never leave the device.

## Accessibility & Inclusion

WCAG AA contrast on the dark bay, visible focus rings, reduced motion honored, touch targets ≥ 44px on mobile, and zero horizontal scroll at 390px.
