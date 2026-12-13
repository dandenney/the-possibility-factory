# Pin High

Pin High is a one-handed golf journal. The app, round data and wrap-up tool all work locally. The project directory, Netlify origin (https://round-tape.netlify.app), IndexedDB database and `round-tape/v1` ZIP format keep their original identifiers so existing rounds stay accessible.

## On the course

1. Open the HTTPS site while connected and let it finish installing. On iPhone, use Add to Home Screen, open the installed app online and check that it reopens offline before leaving.
2. The first visit starts a blank nine. Use the three-dot menu for 18 holes, course, tees, optional GPS, saved rounds or a new round.
3. After each full shot, tap **Add shot note** and use the keyboard mic or type. Try “Seven iron, pulled left, 145 yards.” Tap **Save note** or press Return. Dictation availability and processing depend on your keyboard, device and language settings. The app receives text and never requests microphone access for notes.
4. The video button opens the camera or file picker. Tap the latest entry to review a clip, fix dictation or adjust tags. Use the arrows or swipe across the landscape to change holes, or tap the hole number to jump, set par or enter a score.
5. **Round log** shows shots and insights. Pair a scorecard there and use **Export** to save a ZIP with your notes and media. Export before clearing site data or switching devices.

## Local wrap-up

From this directory with Node 22.22 or newer, run

```sh
node --experimental-strip-types cli/wrap-up.ts round.zip --scorecard mad-caddie.csv
```

The scorecard argument is optional. CSV and JSON are supported. The CLI writes `report.html`, `round.md`, `round.json` and extracted clips in `media/`. Keep the folder together for playback. The browser's standalone HTML download omits clips.

## Development

Run `pnpm install`, `pnpm dev` and `pnpm check` from this folder. Use `pnpm build && pnpm preview` to test offline caching. Vite adds the final asset filenames and cache version to the production service worker. The dev server skips registration.
