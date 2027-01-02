---
title: "kron"
specimen: "BB-062"
creator: "samuellawrentz"
creatorUrl: "https://github.com/samuellawrentz"
repo: "https://github.com/samuellawrentz/kron"
xPost: "https://x.com/samuellawrentz/status/2139354488439980090"
category: "Ports & CLIs"
status: "Active"
featured: false
addedAt: "2027-01-02"
summary: "A cron scheduler with job history, logs, alerts and support for importing crontabs."
demonstrates: "The Blood port wraps `schedule.CronSchedule` with optional date rules and a `Vec<u8>` for nearest-weekday requests."
tags:
  - "cron"
  - "scheduling"
  - "cli"
---

In `cron.blood`, the port preserves expressions from the Rust scheduler. For example, `15W` means the weekday closest to the fifteenth and `fri#2` means the second Friday.