---
title: "Bloodworks"
specimen: "BB-005"
creator: "@arjunkshah12345-hash"
creatorUrl: "https://github.com/arjunkshah12345-hash"
repo: "https://github.com/arjunkshah12345-hash/bloodworks"
demo: "https://arjunkshah12345-hash.github.io/bloodworks/"
category: "Graphics & WASM"
status: "Demo"
featured: true
addedAt: "2026-12-24"
bloodVersion: "0.0.20"
metric: "1M droplets · 1 thread"
summary: "Four browser WebAssembly demos—a million droplets with a live Blood/JS switch, an 8,192-enemy survivors game, 14-material falling sand, and a chess engine."
demonstrates: "Blood's wasm32 target sharing a single flat @repr(C) world struct directly with JavaScript typed arrays for zero-copy, single-threaded million-particle throughput."
tags:
  - "wasm32"
  - "repr-c"
  - "particles"
  - "chess"
---

Bloodworks puts Blood's WebAssembly output head-to-head against JavaScript in the browser. Each demo allocates one flat `@repr(C)` struct for the entire simulation state and maps browser typed arrays directly onto linear memory.

Includes Million (1,000,000 droplets with a live Blood vs. JS toggle), Hemorrhage (up to 8,192 enemies), Clot (480x270 falling sand with 14 materials), and Cold Blood (complete chess engine).
