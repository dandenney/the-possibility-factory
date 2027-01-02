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
bloodVersion: "0.0.25"
summary: "A media toolkit that accepts FFmpeg arguments and passes commands it cannot handle to an installed FFmpeg."
demonstrates: "The MP4 opener declares `needs { std.sys.Fs }`, closes its file with `defer` and converts parser and I/O errors to one typed failure with `catch`."
tags:
  - "ffmpeg"
  - "video"
  - "audio"
---

In `dropin/copying.blood`, `open_as_written` returns the parsed movie and its input as a tuple with `move`. In `libs/hls/make.blood`, the segmenter looks for keyframes at or after each multiple of the requested length.
