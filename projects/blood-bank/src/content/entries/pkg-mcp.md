---
title: "pkg/mcp"
specimen: "BB-011"
creator: "Anomaly"
creatorUrl: "https://github.com/anomalyco"
repo: "https://github.com/anomalyco/blood/tree/dev/pkg/mcp"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2026-12-24"
bloodVersion: "0.0.23"
metric: "MCP 2025-11-25 · 0 unsafe"
summary: "Pure-Blood, zero-unsafe, sans-I/O Model Context Protocol server core layered on pkg/jsonrpc with a thin stdio transport."
demonstrates: "Sans-I/O protocol architecture in Blood—mcp.Session yields typed events to your own loop so handlers keep arbitrary needs, fails, and std.mem.Arena state without effect erasure."
tags:
  - "mcp"
  - "sans-io"
  - "zero-unsafe"
  - "jsonrpc"
---

Instead of boxing callbacks behind trait objects, `pkg/mcp` runs with `caps: []` and lets callers drive the event loop with their own effect layers and arena allocators. Supports protocol versions `2025-06-18` and `2025-11-25`, tools with `inputSchema`/`outputSchema`, resources, prompts, cancellation, and progress notifications.
