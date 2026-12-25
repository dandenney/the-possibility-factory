---
title: "typ0"
specimen: "BB-002"
creator: "@galfrevn"
creatorUrl: "https://github.com/galfrevn"
repo: "https://github.com/galfrevn/typ0"
demo: "https://typ0.sh"
category: "AI & Agents"
status: "Active"
featured: true
addedAt: "2026-12-25"
bloodVersion: "0.0.20"
metric: "214 KB binary"
summary: "A terminal coding agent in a single sub-300 KB native executable that reads, edits, pipes diffs, runs subagents, and loads AGENTS.md."
demonstrates: "Extreme native binary compactness (~214 KB) and instant CLI startup for an interactive LLM coding harness with parallel subagents and MCP server support."
tags:
  - "coding-agent"
  - "cli"
  - "small-binary"
  - "mcp"
---

`typ0` packs a full terminal coding agent—file editing, diff review, `/undo`, subagents, `.agents/skills` loading, `.mcp.json` servers, and shell piping (`git diff | typ0 ask "..."`)—into a single executable under 300 KB written in Blood with a thin C shim for OS calls.

Supports OpenAI, Anthropic, Google, Mistral, xAI, DeepSeek, OpenRouter, Ollama, LM Studio, and Vercel AI Gateway.
