---
title: "Bloodchain"
specimen: "BB-061"
creator: "kurai021"
creatorUrl: "https://github.com/kurai021"
repo: "https://github.com/kurai021/bloodchain"
xPost: "https://x.com/kurai021/status/2139370022627631373"
category: "Simulations"
status: "Experimental"
featured: false
addedAt: "2027-01-02"
summary: "An experimental blockchain with a ledger, a node and a simulator written in Blood."
demonstrates: "The decimal parser returns `u64` base units or fails with `AmountError`, a Blood struct deriving `std.Eq` and `std.Show`."
tags:
  - "ledger"
  - "simulation"
  - "integers"
---

In `amount.blood`, `parse_bld` treats eight decimal places as a hard limit. It rejects extra digits rather than rounding a transfer to the nearest base unit.