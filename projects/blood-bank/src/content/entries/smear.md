---
title: "smear"
specimen: "BB-057"
creator: "alecharmon"
creatorUrl: "https://github.com/alecharmon"
repo: "https://github.com/alecharmon/smear"
category: "Ports & CLIs"
status: "Active"
featured: false
addedAt: "2027-01-02"
summary: "Audio and video tools for macOS and Linux that accept FFmpeg command-line arguments."
demonstrates: "The MP4 reader declares `needs { std.sys.Fs }` and uses `defer` to close the file even when parsing fails."
tags:
  - "ffmpeg"
  - "mp4"
  - "video"
---

In `dropin/copying.blood`, `open_as_written` moves both the movie and its input into a return tuple. Its `catch` branches distinguish a malformed movie from an unreadable file.