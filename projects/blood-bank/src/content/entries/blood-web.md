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
summary: "A Blood framework for static sites, streamed server responses and interactive islands."
demonstrates: "The server renderer writes escaped HTML directly into `std.bytes.Bytes` and keeps open elements on a `Vec<SsrFrame>` stack."
tags:
  - "web"
  - "ssr"
  - "html"
---

In `pkg/web/ssr.blood`, each frame derives `Copy` and records the tag by offset and length. The renderer can track a selected option without building a tree for the whole page.