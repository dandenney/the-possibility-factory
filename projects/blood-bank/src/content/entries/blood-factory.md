---
title: "Blood Factory"
specimen: "BB-015"
creator: "Build on Blood"
creatorUrl: "https://github.com/build-on-blood"
repo: "https://github.com/build-on-blood/blood-factory"
xPost: "https://x.com/zbits33/status/2136634830343508063"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2026-12-26"
bloodVersion: "0.0.23"
metric: "5 templates · 14 tools"
summary: "Spec-to-binary project factory for scaffolding and verifying capability-gated Blood tools, reproducible builds, effect sandboxes, and agent sidecars."
demonstrates: "Blood package capability ceilings, negative service-wiring controls, deterministic provide-based effect tests, C-ABI workers, and byte-for-byte reproducible dual builds assembled into one verification pipeline."
tags:
  - "capabilities"
  - "reproducible-builds"
  - "agent-tooling"
  - "templates"
---

Blood Factory turns a declarative capability specification and Blood source into a checked, tested, dual-built artifact with a manifest and build receipt. Its five starter templates cover policy cages, binary validation, C-ABI workers, effect sandboxes, and sidecar CLIs.

The repository also ships fourteen small Blood tools and an MCP JSON-RPC firewall. Verification combines `blood check`, leak controls that must fail capability wiring, deterministic tests with fake effects, fuzz or trap-firewall runtime checks, and clean-store builds whose output hashes must match.
