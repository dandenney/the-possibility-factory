---
title: "blood-benchmarks"
specimen: "BB-012"
creator: "Anomaly"
creatorUrl: "https://github.com/anomalyco"
repo: "https://github.com/anomalyco/blood-benchmarks"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2026-12-22"
bloodVersion: "0.0.19"
metric: "235 bbench receipts"
summary: "Reproducible, zero-unsafe benchmark suite comparing Blood against Rust, C, C++, and Go across JSON, regex, compression, and CLI workloads."
demonstrates: "A/A-gated LLVM -O3 and ThinLTO performance receipts with parity verification, noise disclosures, and explicit reporting of where Blood still trails."
tags:
  - "benchmarks"
  - "zero-unsafe"
  - "llvm"
  - "methodology"
---

`blood-benchmarks` backs Blood's performance claims with reproducible ABBA/random runs (`bbench --hw --max-load 0.5 --lock --json`) and an interactive dark-mode receipt viewer, including the 10 of 41 workloads where Blood currently runs slower than its C/Rust rivals.
