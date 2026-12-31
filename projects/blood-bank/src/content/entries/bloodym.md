---
title: "Bloodym"
specimen: "BB-036"
creator: "gusquadri"
creatorUrl: "https://github.com/gusquadri"
repo: "https://github.com/gusquadri/bloodym"
category: "Desktop Apps"
status: "Active"
featured: false
addedAt: "2026-12-31"
summary: "YouTube Music player for macOS and Linux with desktop and terminal interfaces."
demonstrates: "Blood effect signatures distinguish reading configuration from searching the music catalog over HTTP."
tags:
  - "audio"
  - "music"
  - "terminal"
---

In `packages/app/main.blood`, the configuration helper needs `std.sys.Env` to resolve the settings directory. The command-line search function instead requests `http.Client` and `std.sys.Stdio` to fetch and display results.
