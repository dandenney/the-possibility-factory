---
title: "SLAY"
specimen: "BB-051"
creator: "ThunderKhan"
creatorUrl: "https://github.com/ThunderKhan"
repo: "https://github.com/ThunderKhan/slay"
xPost: "https://x.com/ThunderBorneK/status/2139025281474335014"
category: "Ports & CLIs"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A command-line cleaner for development dependencies, build artifacts and caches."
demonstrates: "The read-only scan entry point declares filesystem, environment and standard I/O capabilities alongside `fails { std.sys.IoError }`."
tags:
  - "disk-usage"
  - "cli"
  - "build-cache"
---

In `api_scan.blood`, the scanner requires absolute paths for both the starting directory and its configuration. It resolves the root, checks that it is a directory and rejects configuration that is not a JSON object.
