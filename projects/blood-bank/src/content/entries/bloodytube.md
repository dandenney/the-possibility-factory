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
summary: "A single player for YouTube and YouTube Music on Mac, Linux and Android."
demonstrates: "The song search worker declares `needs { http.Client }` and matches the result into `SearchLoaded` or `SearchFailed` messages."
tags:
  - "video"
  - "music"
  - "channels"
---

In `packages/lanes/workers.blood`, `tell` moves a message into a channel with `try_send`, then calls `Front.ring()` to notify the interface. Blood declares `Front` as a shareable service.