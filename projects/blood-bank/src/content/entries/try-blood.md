---
title: "try"
specimen: "BB-034"
creator: "tobi"
creatorUrl: "https://github.com/tobi"
repo: "https://github.com/tobi/try-blood"
category: "Ports & CLIs"
status: "Active"
featured: false
addedAt: "2026-12-31"
summary: "An inline fuzzy picker for creating and revisiting short-lived project directories."
demonstrates: "The Blood entry point separates shell initialization from picker execution and declares standard I/O with `needs { std.sys.Stdio }` for error reporting."
tags:
  - "shell"
  - "fuzzy-search"
  - "workspaces"
---

The binary works with a shell hook so the selected directory can become the current directory in the calling shell. `main.blood` includes setup instructions for Bash, Zsh and Fish when the hook is missing.
