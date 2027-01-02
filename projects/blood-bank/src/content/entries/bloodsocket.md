---
title: "BloodSocket"
specimen: "BB-063"
creator: "Maraco91"
creatorUrl: "https://github.com/Maraco91"
repo: "https://github.com/Maraco91/BloodSocket"
xPost: "https://x.com/MaracoDev/status/2138845702063296587"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2027-01-02"
summary: "A WebSocket server written in Blood and C for applications using the Pusher protocol."
demonstrates: "Presence channels use `std.json.Cursor` and the `??` fallback operator to read a user ID as either text or an unsigned integer."
tags:
  - "websocket"
  - "presence"
  - "json"
---

In `src/presence.blood`, `user_id` converts numeric IDs with `std.text.show`. The caller can then check the length of either form with the same code.