---
title: "Blust"
specimen: "BB-023"
creator: "Amr Ragaey"
creatorUrl: "https://github.com/amragaey"
repo: "https://github.com/amragaey/blust"
xPost: "https://x.com/amragaey/status/2137200143216808331"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2026-12-27"
bloodVersion: "0.0.25"
metric: "227k JSON req/s · 2.2 MiB"
summary: "Express-shaped Blood web framework with routing, middleware, typed JSON bodies, OpenAPI docs, in-process injection tests, graceful shutdown, and optional package cells."
demonstrates: "Blood packaging a small native HTTP framework around explicit state and capability grants, with socket-free request tests and reproducible cross-framework throughput and memory measurements."
tags:
  - "http-framework"
  - "capabilities"
  - "openapi"
  - "benchmarks"
---

Blust exposes familiar `app.get`, `app.use`, and response helpers while keeping application state explicit and package capabilities visible. Optional cells add CORS, compression, authentication, rate limiting, static files, and other middleware without enlarging the core package.

The repository includes a project template, production guide, more than a dozen focused Blood test modules, CI, raw benchmark results, and scripts for rebuilding every compared server. Its Apple M4 Max run measured 227,095 JSON requests per second at 2.2 MiB, with the README limiting that result to trivial loopback routes and a fixed one-core setup.
