---
title: "bloodsim"
specimen: "BB-038"
creator: "rfaturriza"
creatorUrl: "https://github.com/rfaturriza"
repo: "https://github.com/rfaturriza/bloodsim"
category: "Simulations"
status: "Experimental"
featured: false
addedAt: "2026-12-31"
summary: "An experimental Android simulator that reads APK manifests and layouts without a JVM."
demonstrates: "A Blood binary XML parser identifies the launcher activity and classifies widgets from compiled Android layout resources."
tags:
  - "android"
  - "apk"
  - "binary-xml"
---

The bridge in `packages/aosp-bridge/axml.blood` resolves strings and resource IDs before interpreting the XML. Separate entry points extract manifest information and parse layouts. This is a simulator, not a full Android system image.
