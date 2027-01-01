---
title: "Blood Native"
specimen: "BB-046"
creator: "erkamyaman"
creatorUrl: "https://github.com/erkamyaman"
repo: "https://github.com/erkamyaman/blood-native"
xPost: "https://x.com/erkamyaman_ng/status/2138333681609589169"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A framework for building native iOS and Android screens in Blood with Expo."
demonstrates: "The generic `View.native<Msg>` builder pairs each new node with `defer v.close()` and handles malformed JSON properties locally."
tags:
  - "mobile"
  - "expo"
  - "ios"
  - "android"
---

In `blood/native/foreign.blood`, a `std.json.Cursor` walks the properties of a native view. String values get their own setter, while other values pass through as raw JSON.
