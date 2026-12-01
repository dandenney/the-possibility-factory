#!/bin/sh
# Pre-renders src/diagrams/*.mmd to public/mermaid/*.svg with Mermaid's default theme,
# the way an agent's Mermaid block usually lands. Offline only; the site ships the SVGs.
set -e
cd "$(dirname "$0")/.."
CHROME="${PUPPETEER_EXECUTABLE_PATH:-$(command -v google-chrome || command -v chromium)}"
printf '{"executablePath":"%s","args":["--no-sandbox"]}' "$CHROME" > /tmp/drawn-up-puppeteer.json
mkdir -p public/mermaid
for f in src/diagrams/*.mmd; do
  slug=$(basename "$f" .mmd)
  pnpm dlx @mermaid-js/mermaid-cli@11.12.0 -q -p /tmp/drawn-up-puppeteer.json -b white -i "$f" -o "public/mermaid/$slug.svg"
done
