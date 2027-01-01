---
title: "Blood Native"
specimen: "BB-046"
creator: "erkamyaman"
creatorUrl: "https://github.com/erkamyaman"
repo: "https://github.com/erkamyaman/blood-native"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2027-01-01"
bloodVersion: "0.0.30"
summary: "Build native iOS and Android apps in Blood, running via Expo's Fabric renderer or standalone Plasma without JavaScript."
demonstrates: "Uses generic View<Msg> builders, defer cleanup, and fails { std.json.Bad } error propagation to bridge Blood UI trees to native UIKit and Android views."
tags:
  - "mobile"
  - "ios"
  - "android"
  - "expo"
  - "native-ui"
---

The Blood runtime under `blood/native/` models device metrics with `@derive(Copy, Eq)` structs in `env.blood` and routes phone lifecycle callbacks with `move` message ownership in `events.blood`.

In `blood/native/foreign.blood`, `View.native<Msg>` uses `defer v.close()` to balance tree nodes and parses JSON prop payloads via `std.json.Cursor` with `fails { std.json.Bad }`. The same Blood screens target either Expo (via React Native's Fabric renderer) or the experimental JS-free Plasma runtime where Blood computes layout directly for Swift and Java hosts.
