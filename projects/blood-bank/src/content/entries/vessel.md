---
title: "Vessel"
specimen: "BB-014"
creator: "Han Wang"
creatorUrl: "https://github.com/handotdev"
repo: "https://github.com/handotdev/vessel"
demo: "https://vesseljs.com"
xPost: "https://x.com/handotdev/status/2136853601142341794"
category: "Libraries & Tooling"
status: "Experimental"
featured: false
addedAt: "2026-12-26"
metric: "1.08 ms p50 · alpha.18"
summary: "Alpha React framework that uses a native Blood HTTP and static-file server, server-rendered routes, plain HTML forms, and selective client hydration."
demonstrates: "Blood handling HTTP transport, routing, replies, static files, and standalone serving beneath a React framework, with reproducible raw benchmark data and a zero-JavaScript path for native forms."
tags:
  - "react"
  - "http-server"
  - "server-rendering"
  - "benchmarks"
---

Vessel pairs React application code with a native server implemented in Blood. Loaders and rendering run server-side, ordinary forms work without browser JavaScript, and interactive controls can be hydrated selectively.

Its repository contains the Blood transport and server sources, benchmark harnesses, raw JSON results, and a standalone-build experiment. In the published alpha.18 100-page catalog test, Vessel recorded a 1.078 ms median fresh-HTML response time across 12 Linux rounds with 32 clients; the project also documents its limits, including warmup failures when 256 connections opened simultaneously.
