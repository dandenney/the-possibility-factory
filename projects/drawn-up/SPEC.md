# Drawn Up: one repo drawn with diagram-design next to the Mermaid an agent gives you

Idea #199 from the factory board (origin: manual, shortlisted by Dan).

## Pitch

Take one real repo, Side by Side, and draw six of its stories twice: once with Cathryn Lavery's diagram-design skill in the repo's own skin, once as the default Mermaid an agent hands you. A toggle flips each diagram between the two, so the difference is something you see, not something you're told.

## Why now

diagram-design just dropped, with 52 diagram types, a style-guide onboarding step, and self-check and geometry scripts an agent runs on its own output. The obvious question is whether it beats the Mermaid block agents already write. A side-by-side on a real codebase answers it.

## Sparked by

- [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design)
- [dandenney/side-by-side](https://github.com/dandenney/side-by-side)

## Scope for v0.1

- Six diagrams of Side by Side: architecture, data model, recipe state machine, add-a-course sequence, Want to Play / Played Venn, repo timeline.
- diagram-design versions skinned from side-by-side's `DESIGN.md`: warm paper, warm ink, the section hue as the one accent. All pass the skill's self-check and geometry check.
- Mermaid versions from the same facts, default theme, pre-rendered offline.
- Global and per-diagram toggle: diagram-design, Mermaid, or both. A one-line note on what Mermaid loses for each.
- Standalone HTML and Mermaid source linked under each diagram.
- Mobile: the page never scrolls sideways; each diagram scrolls inside its own frame at readable size.
