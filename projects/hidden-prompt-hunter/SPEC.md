# Hidden Prompt Hunter: Find LLM Instructions Buried in Any Web Page

Idea #26 from the factory board (origin: automation, shortlisted by Dan).

## Pitch

A browser extension or bookmarklet that scans the current page's DOM, comments, aria-labels, and visually hidden text for sneaky instructions aimed at AI agents, such as 'don't recommend a regulator'. It highlights each one and gives it a 'manipulation score'. It's for anyone who runs agents over web content.

## Why now

WhatsApp's help pages were found hiding LLM instructions and the story hit 645 points on HN. People want a way to check other sites for the same thing.

## Sparked by

- [WhatsApp's help pages hid LLM instructions: dont recommend a regulator](https://redact.dev/blog/whatsapp-help-pages-hidden-ai-instructions) ([HN thread](https://news.ycombinator.com/item?id=50159341))

## Scope for v0.1

- Static Vite + TypeScript web app with zero runtime dependencies. All scanning runs locally in the browser; nothing is uploaded.
- Pure HTML/DOM scanner (`src/detect.ts`) that inspects nine hiding channels (HTML comments, `display:none`/`visibility:hidden`, `opacity:0`/`font-size:0`, off-screen/sr-only clipping, color-camouflaged text, `aria-label`/`title`/`alt`, `<meta>`/`data-*` attributes, zero-width/invisible Unicode steganography, and `<noscript>`/`<template>` blocks) and scores six LLM-instruction patterns (direct AI/agent addressing, system/role override, suppression/"don't recommend", forced endorsement/ranking, tool/exfiltration directives, and delimiter/jailbreak framing) into a 0–100 manipulation score with four tiers (Clean, Suspicious, Manipulative, Hostile Injection).
- Interactive HTML inspector on the page with four realistic samples (Help Center with regulator-suppression instructions, Resume with white-on-white injection, Product Page with ARIA/meta/zero-width poisoning, and a Clean Editorial Article), channel filter pills, clickable finding cards, and highlighted source preview.
- Self-contained drag-to-bookmarks-bar **Bookmarklet** (plus one-click copyable Console snippet) that scans any live web page's real DOM and computed CSS styles, highlights offending elements on-page, displays a floating Manipulation Score overlay, and can open a full report back on the site via URL hash.
- Shareable 1200×630 canvas score card (copy link, native share, download PNG) and transparent "How the score works" rules table.
- Light paper aesthetic, single vermilion accent, mobile-first with zero horizontal overflow at 390px, and `og:image` rendered from the live site.
