---
title: "bloodblock"
specimen: "BB-064"
creator: "thdxr"
creatorUrl: "https://github.com/thdxr"
repo: "https://github.com/thdxr/bloodblock"
xPost: "https://x.com/thdxr/status/2138823043619414443"
category: "Graphics & WASM"
status: "Experimental"
featured: false
addedAt: "2027-01-02"
summary: "A browser extension that can block accounts on X when their posts match a phrase you choose."
demonstrates: "The background WebAssembly engine and blood-web popup share a Blood settings struct that derives both `std.Json` and `web.Wire`."
tags:
  - "wasm32"
  - "browser"
  - "blood-web"
---

In `src/core.blood`, `Settings` defaults to a case-insensitive search for `blood`. The same struct holds the allowlist, whole-word switch and dry-run flag.