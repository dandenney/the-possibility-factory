---
title: "blood-sound"
specimen: "BB-054"
creator: "anomalyco"
creatorUrl: "https://github.com/anomalyco"
repo: "https://github.com/anomalyco/blood-sound"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A code-first sound studio with a Blood library and command-line tools for rendering and timing audio."
demonstrates: "The audition tool moves a Blood engine into a stream and returns the rendered take and its speed as a tuple."
tags:
  - "audio"
  - "rendering"
  - "benchmarking"
---

In `cli/lab/audition.blood`, `bounce_engine` times the render with `std.perf.now_ns()` and compares elapsed time with the requested duration. Its signature exposes `sounds.RateError` to the caller.
