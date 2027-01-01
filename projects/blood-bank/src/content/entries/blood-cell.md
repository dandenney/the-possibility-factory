---
title: "Blood Cell"
specimen: "BB-050"
creator: "bloodcell-dev"
creatorUrl: "https://github.com/bloodcell-dev"
repo: "https://github.com/bloodcell-dev/blood-cell"
xPost: "https://x.com/phcodesage/status/2139021625064563016"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A mobile app framework with GPU-drawn widgets and a build CLI for iOS and Android."
demonstrates: "The Android packager uses a Blood enum for APK and AAB output and declares process and filesystem capabilities with `needs`."
tags:
  - "mobile"
  - "android"
  - "ios"
---

In `cli/android.blood`, the CLI runs `blood pkg info` to locate cached packages. It copies the Android host into the app package so the compiler can build the C sources there.
