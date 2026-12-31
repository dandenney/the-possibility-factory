---
title: "Bloodline"
specimen: "BB-039"
creator: "mkecasewire"
creatorUrl: "https://github.com/mkecasewire"
repo: "https://github.com/mkecasewire/bloodline-daw"
category: "Graphics & WASM"
status: "Experimental"
featured: false
addedAt: "2026-12-31"
summary: "A browser-based audio workstation for recording and arranging music on the local machine."
demonstrates: "The Blood AAF reader reconstructs session and track information while leaving audio retrieval to the host."
tags:
  - "audio"
  - "browser"
  - "aaf"
---

A session file can describe a recording without containing the audio itself. In `aaf/aaf.blood`, the reader exposes project, sound and track information so the host can locate the associated recordings.
