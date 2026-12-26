---
title: "Blood Cages"
specimen: "BB-016"
creator: "Build on Blood"
creatorUrl: "https://github.com/build-on-blood"
repo: "https://github.com/build-on-blood/blood-cages"
xPost: "https://x.com/zbits33/status/2136634830343508063"
category: "AI & Agents"
status: "Active"
featured: false
addedAt: "2026-12-26"
bloodVersion: "0.0.22"
metric: "6 cages · zero Wasm imports"
summary: "Six pure Blood policy and security libraries for depth, spending, secrets, rate limits, agent tool calls, and prompt injection, exposed through native and Wasm wrappers."
demonstrates: "Blood's caps: [] ceiling compile-blocking filesystem, network, environment, process, and standard-I/O effects while pure policy code is exported through C ABI and zero-import Wasm modules."
tags:
  - "capabilities"
  - "wasm32"
  - "c-abi"
  - "agent-security"
---

Blood Cages packages one bounded policy decision per library: JSON depth, spend caps, secret-token detection, rate windows, agent tool calls, and prompt-injection scanning. Python loads native shared libraries through `ctypes`; Node loads freestanding Wasm modules with no imports.

Each cage declares `caps: []`. The verifier checks and lints the Blood source, requires negative controls that attempt forbidden effects to fail, scans for escape hatches, compares two clean builds byte-for-byte, and runs native or Wasm reference tests. The maintainers explicitly position these capability ceilings as a complement—not a replacement—for OS sandboxing.
