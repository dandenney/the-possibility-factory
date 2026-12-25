---
title: "uv-blood"
specimen: "BB-004"
creator: "wired-layer-co-labs"
creatorUrl: "https://github.com/wired-layer-co-labs"
repo: "https://github.com/wired-layer-co-labs/uv-blood"
demo: "https://uv-blood.wired.rs/"
category: "Ports & CLIs"
status: "Active"
featured: true
addedAt: "2026-12-25"
bloodVersion: "0.0.20"
metric: "5.80 MB · 0 unsafe"
summary: "From-scratch rewrite of Astral's uv Python package manager in 37,839 lines of pure Blood—6.22x smaller than upstream uv with 296 passing tests."
demonstrates: "Zero-unsafe systems engineering at scale plus Blood's typed effects (needs / provide) running resolver, cache, and HTTP index tests completely offline via MemFs and Client.Stub."
tags:
  - "zero-unsafe"
  - "typed-effects"
  - "port"
  - "cli"
---

`uv-blood` implements PEP 440 version resolution, PEP 503/508 requirement parsing, PEP 427 wheel tags, and PEP 517/518 source builds in 35 pure-Blood modules with zero `unsafe` blocks and no Python runtime dependency.

Every I/O boundary declares explicit `needs { http.Client, std.sys.Fs, std.sys.Env, std.sys.Process, std.sys.Stdio }` clauses, making all 296 unit and integration tests deterministic without mocking frameworks.
