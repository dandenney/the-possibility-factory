---
title: "Kooler"
specimen: "BB-042"
creator: "kool-dev"
creatorUrl: "https://github.com/kool-dev"
repo: "https://github.com/kool-dev/kooler"
category: "Libraries & Tooling"
status: "Active"
featured: false
addedAt: "2026-12-31"
summary: "A self-hosted object storage server for Linux that accepts requests from S3 clients."
demonstrates: "The Blood request parser declares environment access with `needs` and malformed input with `fails`, separating configuration from decoding errors."
tags:
  - "storage"
  - "s3"
  - "http"
---

In `src/main.blood`, `request_path` percent-decodes the HTTP path and validates the resulting bytes as UTF-8. The server reads its domain and storage root from environment variables.
