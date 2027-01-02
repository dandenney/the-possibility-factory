---
title: "Mochi"
specimen: "BB-059"
creator: "hatif03"
creatorUrl: "https://github.com/hatif03"
repo: "https://github.com/hatif03/mochi"
xPost: "https://x.com/haatifff/status/2139385943387967886"
category: "Desktop Apps"
status: "Active"
featured: false
addedAt: "2027-01-02"
summary: "Local dictation for Windows and Apple Silicon that transcribes speech when you release the talk key."
demonstrates: "Mochi separates a pure `Vec<str>` of engine paths from the lookup that needs `HostIo`, `std.sys.Fs` and `std.sys.Env`."
tags:
  - "dictation"
  - "speech"
  - "desktop"
---

In `app/dictate.blood`, `engine_candidates` looks beside the app and in a sibling engine directory. Launching the app from another folder does not add that folder to the search.