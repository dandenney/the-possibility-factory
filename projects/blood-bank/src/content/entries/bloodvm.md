---
title: "BloodVM"
specimen: "BB-058"
creator: "Deepam02"
creatorUrl: "https://github.com/Deepam02"
repo: "https://github.com/Deepam02/bloodvm"
xPost: "https://x.com/deepam02/status/2139389504481845640"
category: "Ports & CLIs"
status: "Experimental"
featured: false
addedAt: "2027-01-02"
summary: "A microVM monitor written in Blood that targets Firecracker compatibility."
demonstrates: "Board.put_on_bus uses `std.sync.Shared.with_mutex` to allocate each device a PCI address and register set."
tags:
  - "microvm"
  - "pci"
  - "virtualization"
---

In `bloodvm/bus.blood`, the board adds root ports before it checks the slot limit. If the devices no longer fit, the method returns `BootError.BadConfig` through its declared `fails` clause.