---
title: "BloodClock"
specimen: "BB-053"
creator: "Spe1977"
creatorUrl: "https://github.com/Spe1977"
repo: "https://github.com/Spe1977/BloodClock"
xPost: "https://x.com/FrontieraTechIT/status/2139014700721488225"
category: "Desktop Apps"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A Gothic world clock with digital and Roman numeral faces and English and Italian date labels."
demonstrates: "Blood tuple matching pairs a language enum with `std.time.weekday` to choose a localized day label."
tags:
  - "clock"
  - "time-zones"
  - "localization"
---

In `clock.blood`, `reading` looks up the zone offset at the supplied timestamp before computing the local date. A `Reading` holds the formatted labels alongside a typed `std.time.TimeOfDay`.
