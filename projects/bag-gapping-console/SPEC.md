# Bag Gapping Console

A tactile hardware mixer for golf bag yardage gapping, built with Ambient CSS.

## Pitch

Set every club in your golf bag on a physical studio mixing console. Each club gets a brushed-metal vertical fader for its carry yardage, an in-bag toggle switch, and a loft trim knob. Emissive LEDs between adjacent clubs flag clean 10-15 yard gaps in green, tight or stretched gaps in amber, and dead zones or overlaps in red. Dial the bay light knob from range daylight down to dark sim-bay lume, flip between tee and turf carry, or import a Stock Yardage export file.

## Why now

Ambient CSS brings physics-based single-light-source shading, brushed/blasted materials, and automatic night-mode lume to pure CSS and React hardware controls. A golf bag gapping console is a natural fit for the Ball Flight launch-monitor aesthetic and gives golfers an immediate visual way to spot yardage holes or redundant clubs.

## Sparked by

- [Ambient CSS](https://ambientcss.com)
- [Ambient CSS on GitHub](https://github.com/kikkupico/ambientcss)
- [Stock Yardage](https://stock-yardage.netlify.app)

## Scope for v0.1

- 14-slot hardware fader bank covering Driver through Lob Wedge, each with a vertical carry fader, active/mute toggle, and loft trim rotary knob (-2 to +2 degrees).
- Between-club gap bridges with emissive LEDs (green 10-15 yd, amber 6-9 or 16-20 yd, red <=5 overlap or >20 dead zone) and exact yardage delta readouts.
- Master console strip with Tee vs. Turf toggle, Bay Light intensity knob (daylight to sim-bay lume), and Lamp Angle knob rotating the live CSS light vector across every bevel and brushed surface.
- Bag presets (Mid-Handicap 11 with a classic top-of-bag gap, 14-Club Dialed, Short Game Heavy) plus Stock Yardage v1 JSON import.
- Recessed glass diagnostic readout showing active club count, average gap, biggest dead zone, overlaps, and a plain-English gapping suggestion.
- URL hash sharing so any bag setup can be sent as a link; localStorage persistence; mobile-friendly at 390px with no page horizontal scroll.
