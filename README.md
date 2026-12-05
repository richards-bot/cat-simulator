# 🐾 Whiskers at Home

A first-person 3D cat simulator for desktop and mobile browsers, written in plain JavaScript with [Three.js](https://threejs.org/).

You are a house cat and the humans are out. Explore a furnished three-room flat at cat height, jump onto the furniture, sniff out ten snacks, pounce on mice — and decide what to do when the ginger tom from next door squeezes in through the cat flap.

## Run it

Requires Node.js 22 (developed and tested on 22.23).

```bash
npm install
npm run dev        # dev server, prints a URL (default http://localhost:5173)
```

To play on a phone, put it on the same Wi-Fi and open the "Network" URL the dev server prints.

A production build is a folder of static files:

```bash
npm run build      # outputs dist/
npm run preview    # serves dist/ locally (default http://localhost:4173)
```

`dist/` uses relative paths, so it works from any folder on any static web server. It must be served over HTTP — browsers will not load JavaScript modules from a `file://` page.

## How to play

**Objective:** score **300 points** before the 3½-minute clock runs out. The round then ends with a rank, your stats and a **Play again** button. Your best score is remembered in the browser.

| Do this | Points |
| --- | --- |
| Eat a snack (ten in the flat; the best ones are up high) | 10 – 50 each |
| Pounce on a mouse | 25 |
| Pounce on a mouse from on top of furniture (ambush) | 35 |
| Chain catches and snacks within 6 seconds (combo) | up to ×2 |

The dark pill under the clock is your nose: it points at the nearest snack and tells you if it is above or below you. Mice cannot see a cat that is perched well above them, and they freeze for a beat before running.

### The cat flap

About 40 seconds in, **Biscuit** comes through the cat flap in the front door. When you meet him the game pauses and you must choose:

| | 💛 Befriend | ⚔️ Fight |
| --- | --- | --- |
| Straight away | +40 points | A fight starts (45-second limit) |
| Afterwards | Biscuit stays for the rest of the round and catches a mouse for you every ten seconds or so (+10 each) | Pounce on him three times: +20 per hit, +100 for the win, and **double points for 30 seconds**. He leaves through the flap |
| Risk | None | His lunges cost 15 points and break your combo (he hisses first — move, or get up on furniture). Run out the clock and he steals your most valuable remaining snack |

### Controls

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | `W` `A` `S` `D` (or `↑` `↓`) | Left thumb: joystick (appears where you touch) |
| Look | Mouse — click the view to capture it. Or `←` `→`, `PgUp` `PgDn` | Right thumb: drag anywhere |
| Run | Hold `Shift` | Push the joystick all the way |
| Jump | `Space` | **Jump** button |
| Eat / pounce | `E`, `F`, `Enter` or left click | **Pounce** button (turns into **Eat** next to food) |
| Pause | `P` or `Esc` | ⏸ button |
| Sound on / off | `M` | 🔊 button |
| Befriend / fight | `B` / `F`, or click | Tap |

Movement and looking use separate fingers, so you can do both at once. The game is fully playable from the keyboard alone.

### URL options

Add these to the address for testing or slow machines, for example `/?time=60&rival=5`:

| Option | Effect |
| --- | --- |
| `time=<seconds>` | Round length (default 210) |
| `rival=<seconds>` | When Biscuit arrives (default 40) |
| `seed=<number>` | Fixed random seed, for a repeatable round |
| `quality=low` | Start at the lowest graphics setting |

Graphics quality also steps down by itself if the frame rate stays below about 24 fps.

## Develop

```bash
npm test           # unit + integration tests (Vitest) with coverage
npm run lint       # ESLint
npm run build      # production build
npm run e2e        # browser scenarios (Playwright): desktop and mobile
npm run ci         # all of the above
```

First-time setup for the browser scenarios: `npx playwright install chromium`.

### Layout

```
index.html            Page, HUD and screen markup
src/
  main.js             Boot, game loop, app states (menu / playing / paused / choice / over)
  game/               Pure game logic — no DOM, no Three.js, fully unit-tested
    config.js           Every tunable number
    layout/             The flat as data: rooms, walls, furniture, food spots
    physics.js          Player movement and collision against boxes
    nav.js              Floor grid and A* pathfinding for mice and Biscuit
    mice.js  rival.js   Mouse and rival-cat behaviour
    scoring.js          Points, combos, ranks
    game-state.js       Ties it together: updateGame() returns a list of events
  render/             Three.js scene, models, particles, camera
  input/              Keyboard/mouse and multi-touch, merged into one input snapshot
  ui/                 HUD, screens, event-to-feedback text, storage
  audio/              Sound effects synthesised with the Web Audio API (no audio files)
  styles/             CSS
tests/
  unit/  integration/ Vitest
  scenarios/          Playwright, run against the production build
docs/                 SPEC.md, DECISIONS.md
openspec/             Feature specification
```

The game logic produces events (`eat`, `catch`, `rivalChoice`, …). Rendering, sound, haptics and HUD messages are all reactions to those events, which is why the rules can be tested without a browser.

### Debug hook

The Playwright scenarios build with `VITE_TEST_HOOK=1`, exposing `window.__catSim` to set up situations. Normal production builds do not expose this hook.

## Known limitations

- Needs WebGL and a browser from roughly 2023 onwards. There is a message, not a fallback, if WebGL is missing.
- Not tested on physical phones or on Safari/Firefox — see `docs/SPEC.md` for what was verified and how.
- Collision is box-based: round objects (plant pot, bin, lamp bases) have square footprints.
- You walk through Biscuit and the mice rather than bumping into them.
- No gamepad support, no saved games (only the best score), no audio files or music.

## About this repository

The repository started from a Claude Code project template. The workflow files (`CLAUDE.md`, `AGENTS.md`, `.claude/`, `openspec/`, `docs/templates/`, `GETTING-STARTED.md`, `scripts/audit-template.sh`) come from that template and describe how work is tracked with Beads and OpenSpec; they are not needed to run the game.
