---
title: "bloodpdf"
specimen: "BB-027"
creator: "İlyas Akın"
creatorUrl: "https://github.com/ilyasakin"
repo: "https://github.com/ilyasakin/bloodpdf"
demo: "https://ilyasakin.dev/bloodpdf/"
xPost: "https://x.com/ashnwor/status/2137454326553379095"
category: "Graphics & WASM"
status: "Active"
featured: false
addedAt: "2026-12-28"
bloodVersion: "0.0.23"
metric: "56k Blood lines · 0 Wasm imports"
summary: "Pure-Blood HTML and CSS renderer that produces deterministic PDF 1.7 through a native CLI, zero-import WebAssembly module, and browser studio."
demonstrates: "Blood implementing HTML parsing, CSS cascade and paged layout, TrueType subsetting, PNG and SVG handling, DEFLATE, and deterministic PDF writing inside a capability-free Wasm core with no host imports."
tags:
  - "pdf"
  - "wasm32"
  - "html"
  - "css"
  - "capabilities"
---

bloodpdf accepts HTML, CSS, fonts, and images as in-memory data and emits PDF bytes without filesystem or network capabilities in its core. The public source covers layout, pagination, typography, raster and vector media, compression, and the PDF writer; adapters expose the same engine through native, JavaScript, Python, and .NET packages.

The repository includes unit and integration tests, an end-to-end suite, reproducible benchmark scripts, and visual comparisons against headless Chrome. Its live studio runs the zero-import WebAssembly build directly in the browser.
