---
title: "blood-web"
specimen: "BB-056"
creator: "anomalyco"
creatorUrl: "https://github.com/anomalyco"
repo: "https://github.com/anomalyco/blood-web"
category: "Libraries & Tooling"
status: "Experimental"
featured: false
addedAt: "2027-01-02"
bloodVersion: "0.0.30"
summary: "A web framework for writing pages, servers and interactive islands in Blood."
demonstrates: "The generic `View.scope<M, C>` runs a child view with its own message type and lifts its messages into the parent type with a `move` closure."
tags:
  - "web"
  - "ssr"
  - "wasm32"
---

In `pkg/web/ssr.blood`, `SsrSink` writes escaped HTML into a `std.bytes.Bytes` buffer. For strings over 16 bytes, it checks eight bytes at a time for characters that need escaping, using an `@overflow(wrap)` function. The README describes islands as `wasm32-unknown-unknown` modules with no host imports.
