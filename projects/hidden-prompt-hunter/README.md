# Hidden Prompt Hunter

Is a web page quietly whispering instructions to your AI agent? Paste any page's HTML or drag the bookmarklet to your bookmarks bar to scan live pages for sneaky LLM directives buried in HTML comments, visually hidden divs, aria-labels, meta tags, color-camouflaged text, and zero-width Unicode. Every finding is highlighted with its hiding channel and instruction pattern, rolled up into a 0 to 100 manipulation score and a card you can share.

Live: https://hidden-prompt-hunter.netlify.app

- Everything runs locally in your browser with zero backend, analytics, or external API calls.
- Drag the bookmarklet to your bookmarks bar (or copy the console one-liner) to inspect any live web page's real DOM and computed CSS styles, highlight flagged elements on the page, and send the report back to the inspector.
- Includes four built-in sample pages (a WhatsApp-style help center, a prompt-injected resume, an ARIA/Unicode-poisoned product page, and a clean article) so you can test the detector right away.
- "How the score works" lists every hiding channel, instruction pattern, and weight. Heuristic flags are a reason to inspect the source, not proof of malice.
