---
title: "Lancet"
specimen: "BB-020"
creator: "@blazee5"
creatorUrl: "https://github.com/blazee5"
repo: "https://github.com/blazee5/lancet"
xPost: "https://x.com/blzexx/status/2137125547746668963"
category: "Desktop Apps"
status: "Experimental"
featured: false
addedAt: "2026-12-27"
bloodVersion: "0.0.23"
metric: "2.5 MB · 4,000 Blood LOC"
summary: "Native Apple Silicon code editor built around memory-mapped files, a piece table, viewport-only highlighting, multiple cursors, search, themes, tabs, and a command palette."
demonstrates: "Blood's native UI package and memory-safe systems code handling editable gigabyte-scale files through mmap, piece-table slices, sparse line indexing, and bounded viewport rendering."
tags:
  - "code-editor"
  - "gpu-ui"
  - "mmap"
  - "large-files"
---

Lancet is a small native macOS editor with no embedded browser. It memory-maps the original file, stores edits as piece-table slices, indexes one position per 8 KB, and highlights only visible lines.

Its repository includes six Blood test files plus scripts that generate a one-gigabyte log and measure launches consistently. The published M5 Pro run reports the file fully loaded in 0.24 seconds at a 51 MB process footprint, while the README clearly limits that comparison to cached files, clean profiles, and a small number of runs.
