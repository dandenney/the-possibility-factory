---
title: "Bleed"
specimen: "BB-045"
creator: "anomalyco"
creatorUrl: "https://github.com/anomalyco"
repo: "https://github.com/anomalyco/bleed"
category: "Graphics & WASM"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A design editor that combines layout, photo editing, live shaders and code on one canvas."
demonstrates: "The desktop shell translates Blood `pkg/ui` host events into editor input and uses bit flags to schedule redraws."
tags:
  - "design"
  - "shaders"
  - "desktop"
---

In `apps/desktop/bleed/app_state.blood`, the editor can request a frame separately from a refresh of the surrounding controls. After zooming stops, `ED_RET_SETTLE` requests one more pass at full quality.
