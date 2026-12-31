---
title: "hemo"
specimen: "BB-035"
creator: "KartikLabhshetwar"
creatorUrl: "https://github.com/KartikLabhshetwar"
repo: "https://github.com/KartikLabhshetwar/hemo"
category: "Ports & CLIs"
status: "Active"
featured: false
addedAt: "2026-12-31"
summary: "A self-hosted tunnel that gives a local web service a public URL."
demonstrates: "The Blood Flow type accounts for buffer space and receive credit as data moves between the tunnel endpoints."
tags:
  - "networking"
  - "tunnels"
  - "flow-control"
---

In `src/flow.blood`, receiving bytes and consuming them are separate operations. The flow controller tracks how much more data can fit and when to return credit to the sender.
