---
title: "Bleed"
specimen: "BB-045"
creator: "Anomaly"
creatorUrl: "https://github.com/anomalyco"
repo: "https://github.com/anomalyco/bleed"
demo: "https://bleed.build/app"
category: "Graphics & WASM"
status: "Active"
featured: false
addedAt: "2027-01-01"
bloodVersion: "0.0.25"
metric: "~285k lines Blood"
summary: "A free, local-first design tool combining layout, photo editing, live shaders, and code on one canvas for people and agents."
demonstrates: "A 40+ package Blood workspace compiling shared scene, shader, photo, CRDT, and vector engines to WebAssembly for the browser and native pkg/ui desktop shells."
tags:
  - "design-tool"
  - "wasm32"
  - "shaders"
  - "pkg-ui"
  - "crdt"
---

Bleed is organized around `workspace.blood` (pinning toolchain `0.0.25`), splitting core subsystems across dedicated packages including `pkg/scene`, `pkg/render`, `pkg/shaders`, `pkg/photo`, `pkg/vector`, `pkg/layout`, `pkg/crdt`, `pkg/codec_psd`, and `pkg/agent`.

The same Blood core (~88% of the repository) compiles to WebAssembly for the browser editor and to native macOS, Windows, and Linux binaries where `apps/desktop/bleed/app_state.blood` translates `pkg/ui` `HostEvent` inputs and redraw bitmasks (`ED_RET_FRAME`, `ED_RET_SETTLE`) into editor frames.
