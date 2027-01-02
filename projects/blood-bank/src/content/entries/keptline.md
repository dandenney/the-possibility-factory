---
title: "Keptline"
specimen: "BB-060"
creator: "neelavalareddy"
creatorUrl: "https://github.com/neelavalareddy"
repo: "https://github.com/neelavalareddy/keptline"
xPost: "https://x.com/bamboozledrng/status/2139371849482191251"
category: "Ports & CLIs"
status: "Experimental"
featured: false
addedAt: "2027-01-02"
summary: "A backup tool that separates automated snapshots from human control over retention and deletion."
demonstrates: "The backup function lists only `SnapshotCreate` and `SnapshotRead` in its Blood `needs` clause. Neither service exposes deletion."
tags:
  - "backup"
  - "effects"
  - "snapshots"
---

In `agent/agent.blood`, even the snapshot creator has more access than the history reader. `history` needs only `SnapshotRead` and returns a vector of snapshot summaries.