---
title: "Leech"
specimen: "BB-047"
creator: "cyriltovena"
creatorUrl: "https://github.com/cyriltovena"
repo: "https://github.com/cyriltovena/leech"
demo: "https://leech-mac.vercel.app/"
category: "Desktop Apps"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A native cross-platform disk explorer built in Blood with Metal, Vulkan, and Direct3D 12 to find large files, review worktrees, and clear build caches."
demonstrates: "Wires platform capabilities in main.blood via provide { ui.WindowHost, std.tasks.Tasks = std.tasks.PoolTasks, ... } and calls getattrlistbulk(2) through @repr(C) FFI structs."
tags:
  - "disk-usage"
  - "metal"
  - "vulkan"
  - "direct3d"
  - "ffi"
---

`package.blood` declares C FFI symbols and per-OS link tables (`macos`, `windows`, and Linux) for native dialogs, menu bar hooks, and bulk filesystem calls such as `getattrlistbulk` and `FindFirstFileExW`.

At startup, `main.blood` binds `std.sys.Host`, `std.sys.FsSys`, `std.os.Libc`, `ui.WindowHost`, and `std.tasks.PoolTasks` inside a `provide` block, while `scan.blood` uses `@repr(C) @derive(Copy)` attribute structs and up to 8 worker tasks to stream folder batches into the live GPU-rendered disk map.
