---
title: "Sculptis"
specimen: "BB-017"
creator: "QromaDigital"
creatorUrl: "https://github.com/QromaDigital"
repo: "https://github.com/QromaDigital/sculptis"
xPost: "https://x.com/tokiyis/status/2137206446748021025"
category: "Graphics & WASM"
status: "Experimental"
featured: false
addedAt: "2026-12-27"
bloodVersion: "0.0.21"
metric: "1.2 MB native · 990 KB Wasm"
summary: "Headless procedural 3D modelling and rendering engine for scripts and AI agents, with mesh inspection, path tracing, format conversion, MCP, HTTP, and browser builds."
demonstrates: "Blood powering a 47,000-line geometry, CAD, rendering, and scripting engine across a compact Windows executable and a browser Wasm module, with reproducible output and performance suites."
tags:
  - "procedural-3d"
  - "wasm32"
  - "path-tracing"
  - "mcp"
---

Sculptis turns a short text script into meshes, renders, drawings, or self-contained interactive pages. Its pure-Blood modelling package covers solid operations, import and export, path tracing, inspection, animation, and a stateful MCP server that lets agents revise a scene incrementally.

The repository includes known-output tests, native-versus-Wasm parity checks, and raw benchmark data. It documents the early limits directly: the browser build is single-threaded, STEP curves are faceted, and some textures and rendering effects do not survive every export path.
