---
title: "Leech"
specimen: "BB-047"
creator: "cyriltovena"
creatorUrl: "https://github.com/cyriltovena"
repo: "https://github.com/cyriltovena/leech"
category: "Desktop Apps"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A desktop disk explorer for finding large files, reviewing worktrees and clearing build caches."
demonstrates: "A Blood `provide` block supplies the window host, filesystem and task pool at the application entry point."
tags:
  - "disk-usage"
  - "filesystem"
  - "native-ui"
---

In `main.blood`, Leech binds `std.tasks.Tasks` to `std.tasks.PoolTasks`. The startup code reads `USERPROFILE` on Windows and `HOME` elsewhere before choosing a scan root.
