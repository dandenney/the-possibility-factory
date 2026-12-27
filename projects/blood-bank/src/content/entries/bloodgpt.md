---
title: "bloodGPT"
specimen: "BB-024"
creator: "Kasper Junge"
creatorUrl: "https://github.com/kasperjunge"
repo: "https://github.com/kasperjunge/bloodgpt"
xPost: "https://x.com/i/status/2137160447417549151"
category: "AI & Agents"
status: "Demo"
featured: false
addedAt: "2026-12-27"
bloodVersion: "0.0.25"
metric: "300 lines · 1,800 weights"
summary: "Single-file character-level GPT that trains on a tiny Danish corpus using one CPU, then samples text from a 1,800-weight transformer."
demonstrates: "A complete transformer training loop, scalar reverse-mode autodiff tape, RMS normalization, causal attention, SGD, and deterministic sampling implemented in roughly 300 lines of Blood."
tags:
  - "transformer"
  - "autodiff"
  - "machine-learning"
  - "single-file"
---

bloodGPT compresses token and position embeddings, one causal attention head, a feed-forward layer, softmax sampling, and its own scalar autodiff engine into one Blood source file with only standard-library dependencies.

Three embedded tests check causal masking, compare 1,320 gradients against central differences, and verify that training reduces loss. The included run is intentionally tiny—122 characters of training text and no held-out set—but it is a complete, reproducible learning example rather than a simulated interface.
