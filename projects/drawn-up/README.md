# Drawn Up

One repo, drawn twice. Six diagrams of [Side by Side](https://github.com/dandenney/side-by-side), our two-person household app, made with Cathryn Lavery's [diagram-design](https://github.com/cathrynlavery/diagram-design) skill and shown next to the default-theme Mermaid an agent hands you, drawn from the same facts. Flip any diagram between the two, or show both.

Live: https://drawn-up.netlify.app

- Architecture, data model, the recipe To Try → Tried state machine, the add-a-course sequence, a Want to Play / Played Venn, and the repo's timeline.
- The diagram-design versions wear Side by Side's own skin: warm paper and ink from its `DESIGN.md`, with each section's hue as the one accent.
- Every diagram passes diagram-design's `self_check.py` and `verify_geometry.py`. Each one also ships as standalone HTML, and its Mermaid source is linked next to it.
- Static page, no runtime calls. The Mermaid SVGs are rendered ahead of time with mermaid-cli.
