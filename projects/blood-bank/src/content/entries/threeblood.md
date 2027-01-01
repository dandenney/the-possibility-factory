---
title: "threeblood"
specimen: "BB-048"
creator: "ThreeNativeHQ"
creatorUrl: "https://github.com/ThreeNativeHQ"
repo: "https://github.com/ThreeNativeHQ/threeblood"
xPost: "https://x.com/joaocoldstart/status/2138805257480393059"
category: "Graphics & WASM"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A port of the Three.js API to Blood for browser rendering with WebAssembly and WebGPU."
demonstrates: "The frame benchmark exports a Blood `setup` function that accepts model bytes and creates a scene, perspective camera and WebGPU renderer."
tags:
  - "webgpu"
  - "wasm"
  - "three-js"
---

In `bench/frame-cost/main.blood`, an empty byte slice selects a grid of cubes sharing one geometry and material. Supplying bytes instead sends the model to `three.GLTFLoader`.
