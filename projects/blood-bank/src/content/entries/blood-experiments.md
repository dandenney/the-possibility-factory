---
title: "Blood Experiments"
specimen: "BB-006"
creator: "@helioLJ"
creatorUrl: "https://github.com/helioLJ"
repo: "https://github.com/helioLJ/blood-experiments"
category: "Simulations"
status: "Demo"
featured: true
addedAt: "2026-12-24"
bloodVersion: "0.0.20"
metric: "6 single-HTML demos"
summary: "Six visual toys compiled from Blood to WebAssembly—falling-sand garden, reacting fluid, 453-fish 3D reef, synthesized piano, 18 WebGPU shaders, and a 3D crash test."
demonstrates: "Using Blood-to-WASM as a portable simulation, physics, shader-compiling, and string-by-string audio synthesis kernel paired with WebGL2/WebGPU in standalone HTML files."
tags:
  - "wasm32"
  - "webgpu"
  - "audio-synth"
  - "simulation"
---

In every toy, Blood handles the simulation rules, physics, sound synthesis, and shader compilation via WebAssembly while WebGL 2 or WebGPU renders the frame. Each build compiles into a single self-contained `.html` file that opens locally without a server.

Includes `garden`, `fluid`, `aquarium` (453 schooling fish), `piano` (synthesized Beethoven), `shaders` (18 live WebGPU scenes), and `crash` (deforming 3D cars).
