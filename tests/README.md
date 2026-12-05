# Tests

| Folder | Runner | Command | Covers |
| --- | --- | --- | --- |
| `unit/` | Vitest | `npm test` | One module at a time: physics, navigation, mice, rival, scoring, feedback text |
| `integration/` | Vitest | `npm test` | Whole-game rules through `updateGame()` |
| `scenarios/` | Playwright | `npm run e2e` | Real browser, production build: desktop keyboard/mouse and mobile touch |

Coverage is measured on `src/game/**` and `src/ui/feedback.js` (thresholds: 90% lines/functions/statements, 80% branches). Rendering, input and DOM code needs a browser and is exercised by the scenarios instead.

## Notes on the browser scenarios

- They need Chromium's new headless mode (`channel: 'chromium'` in `playwright.config.js`). Install it once with `npx playwright install chromium`.
- WebGL runs in software, so scenarios open the game with `quality=low`. One desktop test uses full quality.
- `tests/scenarios/helpers.js` reads and arranges game state through the `window.__catSim` debug hook (for example, teleporting the cat next to food). Input itself always goes through real key presses, mouse moves and touch events.
- Two-finger touch is sent through the DevTools protocol because Playwright's own touchscreen API only taps.
