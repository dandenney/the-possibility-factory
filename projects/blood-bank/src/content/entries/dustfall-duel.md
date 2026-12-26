---
title: "Dustfall Duel"
specimen: "BB-013"
creator: "@kapilshastriwork-maker"
creatorUrl: "https://github.com/kapilshastriwork-maker"
repo: "https://github.com/kapilshastriwork-maker/Dustfall-Duel"
xPost: "https://x.com/KapilShast84592/status/2136710444547285246"
category: "Graphics & WASM"
status: "Demo"
featured: false
addedAt: "2026-12-26"
bloodVersion: "0.0.22"
metric: "20 weapons · 123 tests"
summary: "Turn-based browser artillery game with destructible terrain, 20 distinct weapons, synthesized audio, deterministic simulation, and a Blood-to-Wasm software renderer."
demonstrates: "Blood driving a deterministic 120 Hz Q16.16 game simulation, terrain physics, scoring, weapon behaviors, and a 960×600 RGBA software renderer exported to the browser through Wasm."
tags:
  - "wasm32"
  - "game"
  - "software-rendering"
  - "deterministic-simulation"
---

Dustfall Duel is an original two-player artillery game whose simulation and renderer live in Blood. Seeded SplitMix64 randomness and integer-only math keep VM and Wasm runs deterministic, while the JavaScript host handles pixel blitting, controls, the DOM HUD, and Web Audio.

The repository includes 123 Blood tests plus Wasm parity, headless play, audio, and leak-check scripts. Its 20 weapons exercise cratering, falling dirt, tank movement, projectiles, scoring caps, and effects ranging from tunneling and terrain-building to homing and chained lightning.
