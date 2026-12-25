---
title: "bgrep / bfd / bjq"
specimen: "BB-007"
creator: "Anomaly"
creatorUrl: "https://github.com/anomalyco"
repo: "https://github.com/anomalyco/blood"
demo: "https://blood-lang.org"
category: "Ports & CLIs"
status: "Active"
featured: true
addedAt: "2026-12-22"
bloodVersion: "0.0.23"
metric: "2.37x ripgrep · 15x jq"
summary: "First-party CLI replacements for ripgrep, fd, and jq shipped inside the Blood monorepo to prove stdlib and codegen performance."
demonstrates: "Flagship SIMD, regex, and JSON parsing speed in Blood—2.37x faster than ripgrep on 50 MB regex log searches and 15x faster than jq on 15 MB JSON filtering."
tags:
  - "cli"
  - "simd"
  - "regex"
  - "json"
---

Living under `apps/` in `anomalyco/blood`, `bgrep`, `bfd`, and `bjq` are the reference benchmarks showing what Blood's compiler and standard library can achieve against best-in-class Rust and C command-line tools. `bgrep` accepts ripgrep flags and emits matching output, making side-by-side timing straightforward.
