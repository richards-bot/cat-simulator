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

**Objective:** score **600 points** before the 8-minute clock runs out. Snacks, mice, puzzles, naps and exploring all count, so there is more than one way to get there. The round then ends with a rank, your stats and a **Play again** button. Your best score is remembered in the browser.

| Do this | Points |
| --- | --- |
| Eat a snack (ten at home, six upstairs; the best ones are up high) | 10 – 50 each |
| Pounce on a mouse | 25 |
| Pounce on a mouse from on top of furniture (ambush) | 35 |
| Chain catches and snacks within 6 seconds (combo) | up to ×2 |
| Set paw somewhere new (the yard, the upstairs flat) | 15 each, once |
| Solve a puzzle (four of them) | 90 – 100 each, +100 for all four |
| Find an unusual nap spot | 5 each, once |
| Nap in it | 15 – 30 each, once; +100 for all thirteen |
| Knock something off a ledge (nine of them) | 10 each, once; +40 for all nine |
| Scratch a post three times (three posts) | 15 each, once — and the zoomies |
| Do your business at a litter spot (two snacks eaten, or more) | 4 per snack; +10 the first time at each of three spots, +20 for all three |
| Kick litter over it (three presses) | 6 |

The dark pill under the clock is your nose: it points at the nearest snack and tells you if it is above or below you. Mice cannot see a cat that is perched well above them, and they freeze for a beat before running.

The purple pill under it is the puzzle line: it points at the red dot, or names the puzzle you are standing at. The pause screen keeps a notebook of what is solved, which nap spots you have found, and how many are left.

### The wider world

The cat flap in the back door is yours as well as Biscuit's. Walk at it and it swings open.

- **The yard** — grass, a tree, bins, a flower planter, and an outside staircase along the far wall.
- **The upstairs flat** — up those stairs and in through the neighbours' cat flap. A galley kitchen with a sink and window is on your left as you come in; the hallway runs straight ahead. The open door on the right is the living room (L-shaped sofa on the left, bookshelf and TV ahead, dining table and French windows round to the left). Two doors on the left lead to the bathroom and to a messy bedroom (computer table, window, single bed, world map). The big messy bedroom with the cabin bed is at the end of the corridor, and opposite the second bedroom the stairs go down to a front door that stays shut.

You walk there and back: there are no loading screens and no teleports. Two more mice live upstairs. Biscuit stays in the home flat; if you are out when he calls, he waits for you by the flap and asks his question when you walk back in. (If you pick a fight and then leave, he still wins when the fight timer runs out.)

### Puzzles

| Puzzle | Where | How |
| --- | --- | --- |
| 🔴 Red dot | Starts by the coffee table | Pounce on it. It skips away five times and leads you out of the flap and up the stairs |
| ☕ Knock it off | Upstairs kitchen worktop | Three mugs must go over the edge in the right order. The note on the fridge says which. A wrong mug puts them all back |
| 🎹 Meow-sic | Dance mat in the big bedroom | The mat plays four notes. Step on the pads in the same order. A wrong step and it plays again |
| 🧶 Yarn | Upstairs living room | Walk or pounce into the ball to roll it into the knitting basket. If it gets stuck in a corner it rolls back out |

No puzzle can be lost or made unsolvable, and none pays twice.

### Naps

Thirteen unusual places are worth sleeping in — a cardboard box, the top of the fridge, a sink, someone's keyboard… A spot twinkles faintly until you find it. Stand in it and press `Q` (or the 💤 button): stay still for two and a half seconds and it scores. Each spot pays once to find and once to nap in; napping there again, or on any ordinary bit of floor, is free but worth nothing. Moving cuts a nap short.

### Mischief

Nine things have been left too near an edge: a TV remote on the coffee table, a cactus on the windowsill, a pepper mill, a pot of pens, a glass of water, a watering can in the yard, and three more upstairs. Jump up beside one (an orange ▼ bobs over it when you are near) and press the action control to bat it off. Each one falls once and stays on the floor. If there is food within reach you eat that first, and during the fight with Biscuit the button stays a pounce.

The cat tree at home, a fence post in the yard and the arm of the upstairs sofa can be scratched: three presses beside one give you **the zoomies**, ten seconds of extra speed. A post needs twenty seconds' rest before it works again, pays points only the first time, and is ignored while a mouse is close enough to chase. The pause screen lists what is still on a ledge and which posts you have not tried.

### The litter tray

What goes in must come out. After two snacks a **😳 Nature calls** chip appears and a teal ▼ bobs over the places to go: the litter tray in the corner of your living room by the bookshelf, Gary's tray upstairs, or (you should not) the flower planter in the yard. Stand in one and press the action control (`E`, or the **Go** button), then hold still for a couple of seconds while the cat concentrates. Move and you get stage fright: nothing scored, nothing lost, try again.

You are paid for every snack you have eaten since the last visit. Then press three more times to kick litter over it for a bonus, or stroll off and leave it, in which case that spot needs forty seconds to air. Either way you get eight seconds of the zoomies. With an empty tummy a tray is only somewhere to dig, for no points, so there is nothing to farm: the snacks are the limit.

### Gary

**Gary** lives in the upstairs flat, on the round rug in the small bedroom under the enormous world map. He is fat, ginger, asleep, and has no interest in fighting anybody: there is no way to hurt him or be hurt by him.

- **Nudge him.** Stand beside him and press `E` (or the **Nudge** button). He rolls onto his back, paddles his paws at the ceiling for a bit, and gets up again in his own time. Pouncing on him does the same. The first flop is worth 10 points; after that it is just for fun.
- **Bring him presents.** Five gifts are lying about the world, each with a pink ring and a floating heart: a rubber duck and an odd sock upstairs, a pigeon feather in the yard, and a red ribbon and a squeaky toy fish back home. Press `E` to pick one up (one at a time — it shows in your mouth and on the HUD), carry it to Gary and press `E` again. The further it had to come, the more it scores: 10, 15, 20, 25 and 30 points, plus 50 when he has all five.
- A gift scores once, when Gary gets it. He keeps his presents beside him, so there is nothing to fetch twice. If Biscuit swipes you while you are carrying one, it goes back to where you found it.

The pause screen lists the gifts Gary is still missing and where to look.

### The cat flap

About 45 seconds in, **Biscuit** comes through the cat flap in the back door. When you meet him the game pauses and you must choose:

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
| Eat / bat / scratch / carry / pounce | `E`, `F`, `Enter` or left click | **Pounce** button (turns into **Eat** next to food, **Bat** next to a mug, **Knock off** beside something on a ledge, **Scratch** at a post, **Pick up** at a gift, **Give** or **Nudge** beside Gary) |
| Nap | `Q` or `Z` | 💤 button (glows at a nap spot) |
| Pause | `P` or `Esc` | ⏸ button |
| Sound on / off | `M` | 🔊 button |
| Befriend / fight | `B` / `F`, or click | Tap |

Movement and looking use separate fingers, so you can do both at once. The game is fully playable from the keyboard alone.

The first time you play, a tip line teaches looking, walking, jumping and the action control one at a time; each tip goes away when you do what it says, and they stay off afterwards.

**Comfort settings** (a fold-away panel on the start and pause screens, remembered in the browser): look speed from 0.5× to 2×, inverted up/down look, a left-handed touch layout that puts the joystick under the right thumb, and a switch to show the tips again.

### URL options

Add these to the address for testing or slow machines, for example `/?time=60&rival=5`:

| Option | Effect |
| --- | --- |
| `time=<seconds>` | Round length (default 480) |
| `rival=<seconds>` | When Biscuit arrives (default 45) |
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
    layout/             The world as data: both flats, the yard, stairs, food, nap spots, puzzle props
    gary.js             Gary: nudge-over roll, gifts carried and given once
    naps.js             Nap spots: find once, sleep once
    puzzles/            Red dot, mugs, dance mat, yarn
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

The Playwright scenarios build with `VITE_TEST_HOOK=1`, exposing `window.__catSim` to set up situations and to read back what was drawn (`inspect`, `garyRoll`, `flapAngleOf`). Normal production builds do not expose this hook.

## Known limitations

- Needs WebGL and a browser from roughly 2023 onwards. There is a message, not a fallback, if WebGL is missing.
- Not tested on physical phones or on Safari/Firefox — see `docs/SPEC.md` for what was verified and how.
- Collision is box-based: round objects (plant pot, bin, lamp bases) have square footprints.
- You walk through Biscuit and the mice rather than bumping into them.
- Biscuit and his fight stay in the home flat. He does not follow you outside.
- Gary never leaves his rug, and you walk through him as you do through Biscuit. A carried gift is drawn in front of the cat at a fixed height; it does not follow the camera when you look up or down.
- The world map is a blocky sketch of the continents, not a survey.
- Walls do not cast shadows, so rooms are lit evenly; only furniture and the cat's surroundings near the player are shadowed.
- The upstairs layout is one reading of a written description — the assumptions are listed in `docs/DECISIONS.md` (ADR-008).
- In software rendering (as used by the automated browser tests) the first frame after pressing Play can take about a second.
- Things knocked off a ledge do not bounce, roll or break, and cannot be put back; you walk through them on the floor.
- The left-handed layout moves the joystick and the three action buttons only; pause and mute stay top right.
- No gamepad support, no saved games (only the best score and comfort settings), no audio files or music.

## About this repository

The repository started from a Claude Code project template. The workflow files (`CLAUDE.md`, `AGENTS.md`, `.claude/`, `openspec/`, `docs/templates/`, `GETTING-STARTED.md`, `scripts/audit-template.sh`) come from that template and describe how work is tracked with Beads and OpenSpec; they are not needed to run the game.
