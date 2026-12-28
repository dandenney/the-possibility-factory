---
title: "BloodGrip"
specimen: "BB-030"
creator: "Pablo Thiermann"
creatorUrl: "https://github.com/IchoTolotos"
repo: "https://github.com/IchoTolotos/bloodgrip"
xPost: "https://x.com/ThiermannPablo/status/2137486238433391065"
category: "Graphics & WASM"
status: "Active"
featured: false
addedAt: "2026-12-28"
bloodVersion: "0.0.23"
metric: "32 Blood files · 7.6k lines"
summary: "Bloodshot camera-motion library that turns timed camera marks into physically weighted takes, real lens behavior, support changes, and machine-readable quality reports."
demonstrates: "Blood modeling deterministic camera paths, independently timed aim and focus, fifteen physical support profiles, sampled real-world motion, lens geometry, and diagnostics that agents can use before rendering a film."
tags:
  - "camera"
  - "filmmaking"
  - "deterministic-motion"
  - "agent-tooling"
  - "bloodshot"
---

BloodGrip lets a film specify where a camera stands, what it sees, and when; it derives a continuous take with starts, stops, body movement, focus pulls, and lens behavior. Fifteen support profiles cover handheld rigs, dollies, cranes, vehicles, and drones, while seven lens sets encode sensor and aperture constraints.

The library includes Blood source, tests, a complete starter film, rendered comparisons, and checked-in motion recordings with provenance. Its report samples takes at film rate to identify implausible acceleration, framing, cuts, or focus behavior and only recommends an automatic correction after testing that correction.
