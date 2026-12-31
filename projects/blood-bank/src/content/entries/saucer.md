---
title: "Saucer"
specimen: "BB-043"
creator: "archodev"
creatorUrl: "https://github.com/archodev"
repo: "https://github.com/archodev/saucer"
category: "Graphics & WASM"
status: "Active"
featured: false
addedAt: "2026-12-31"
summary: "A real-time 3D engine for Apple GPUs with examples ranging from a single ring to a crowd scene."
demonstrates: "The minimal Blood example implements `saucer.Scene`, setting a camera in `setup` and issuing draw calls in `frame`."
tags:
  - "3d"
  - "apple-gpu"
  - "rendering"
---

In `examples/hello/main.blood`, an empty `Hello` struct supplies the scene behavior. The engine passes a mutable world to both callbacks and a time value to the frame callback to draw a gold ring over a checked floor.
