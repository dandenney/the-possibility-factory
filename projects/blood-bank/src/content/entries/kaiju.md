---
title: "Kaiju"
specimen: "BB-037"
creator: "bjarneo"
creatorUrl: "https://github.com/bjarneo"
repo: "https://github.com/bjarneo/kaiju"
category: "Desktop Apps"
status: "Active"
featured: false
addedAt: "2026-12-31"
summary: "A Wayland terminal emulator with split panes, shaders and a client-server mode."
demonstrates: "The Blood entry point uses `needs` to declare system capabilities and `provide { Sys }` to supply the host service for client commands."
tags:
  - "terminal"
  - "wayland"
  - "linux"
---

Kaiju can run as a standalone terminal or connect to a daemon. In `src/main.blood`, both the `kaijuclient` executable name and the `client` subcommand route to the same client handler.
