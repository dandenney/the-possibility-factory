---
title: "biopsy"
specimen: "BB-021"
creator: "Ahmet SIRIM"
creatorUrl: "https://github.com/AhmetSIRIM"
repo: "https://github.com/AhmetSIRIM/biopsy"
category: "Ports & CLIs"
status: "Active"
featured: false
addedAt: "2026-12-27"
bloodVersion: "0.0.24"
metric: "70 Blood files · 13,293 LOC"
summary: "Native APK inspection CLI covering nearly all Android apkanalyzer commands plus pull-request-ready diffs, without Java or the Android SDK at runtime."
demonstrates: "Blood parsing ZIP, binary Android resources, manifests, DEX bytecode, ProGuard metadata, and nested untrusted archives in a single native CLI with parity and benchmark harnesses."
tags:
  - "android"
  - "apk"
  - "binary-parsing"
  - "cli"
---

biopsy reproduces all but three `apkanalyzer` commands and adds an APK-to-APK Markdown diff for release reviews. The implementation reads manifests, resources, DEX structures, archives, and mapping files directly in Blood, with explicit work and size limits for hostile inputs.

The repository includes unit tests across each parser, downloadable macOS and Linux releases, real APK fixtures, and a comparison script that checks output and exit-status parity against Android's Java tool. Its reproducible benchmark harness reports the largest gains on short commands where JVM startup dominates, while documenting cases where memory use or behavior differs.
