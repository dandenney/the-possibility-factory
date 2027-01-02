---
title: "BloodyTube"
specimen: "BB-055"
creator: "harshabuddala"
creatorUrl: "https://github.com/harshabuddala"
repo: "https://github.com/harshabuddala/bloodytube"
category: "Desktop Apps"
status: "Active"
featured: false
addedAt: "2027-01-02"
summary: "A YouTube and YouTube Music app for Mac, Android and Linux."
demonstrates: "Worker functions declare `needs { http.Client }` and match `try` results into typed messages for the app."
tags:
  - "video"
  - "music"
  - "android"
---

In `packages/lanes/workers.blood`, a `shareable service` named `Front` lets workers ring the interface after sending to a `std.sync.Channel`. Lyric IDs sit in a `Shared<Mutex<Map<str, str>>>` cache capped at 64 entries.
