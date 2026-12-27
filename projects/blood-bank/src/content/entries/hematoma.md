---
title: "hematoma"
specimen: "BB-022"
creator: "Ahmet SIRIM"
creatorUrl: "https://github.com/AhmetSIRIM"
repo: "https://github.com/AhmetSIRIM/hematoma"
category: "Ports & CLIs"
status: "Active"
featured: false
addedAt: "2026-12-27"
bloodVersion: "0.0.25"
metric: "18,418 Blood LOC · 160 files"
summary: "Native Android heap-dump analyzer that finds application and library leaks, emits LeakCanary-style text or JSON reports, and runs without Java."
demonstrates: "Blood indexing large HPROF files, traversing object graphs, applying LeakCanary inspection rules, and bounding hostile-input work in a tested multi-package native analysis pipeline."
tags:
  - "android"
  - "memory-analysis"
  - "hprof"
  - "cli"
---

hematoma reads Android HPROF files, identifies leaking objects, computes paths from garbage-collector roots, estimates retained memory, and groups causes into LeakCanary-style reports. It can also emit structured JSON and fail CI when application leaks are found.

The repository contains extensive Blood tests, sample-dump comparison tooling, release binaries, and a Go measurement harness that checks reports against Shark before timing them. Published runs report 13–25× lower elapsed time on the included dumps, alongside detailed format limits, unsupported features, and memory-growth caveats.
