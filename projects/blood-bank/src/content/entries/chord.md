---
title: "chord"
specimen: "BB-049"
creator: "IKatsuba"
creatorUrl: "https://github.com/IKatsuba"
repo: "https://github.com/IKatsuba/chord"
xPost: "https://x.com/katsuba_igor/status/2139014092757340447"
category: "AI & Agents"
status: "Active"
featured: false
addedAt: "2027-01-01"
summary: "A terminal workspace for running coding agents such as Claude Code, Codex and Gemini CLI side by side."
demonstrates: "The Blood `App` struct separates session state from I/O with typed vectors of requests for the host loop."
tags:
  - "terminal"
  - "coding-agents"
  - "sessions"
---

In `app/app.blood`, sessions queue terminal operations, file searches and record writes separately. The loop drains those queues so the session logic never has to read a clock or touch a terminal directly.
