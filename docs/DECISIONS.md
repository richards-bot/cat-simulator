# Architecture Decision Log

Record significant technical decisions here. AI agents read this to understand why things are the way they are.

## Template

```markdown
## ADR-XXX: [Title]

**Date:** YYYY-MM-DD | **Status:** Proposed | Accepted | Deprecated | Superseded by ADR-XXX

### Context
[Why are we making this decision?]

### Decision
[What did we decide?]

### Options Considered
- **Option A:** [Pros] / [Cons]
- **Option B:** [Pros] / [Cons]

### Consequences
[What becomes easier or harder?]
```

---

## Decisions

## ADR-001: Plain JavaScript, Three.js and Vite

**Date:** 2026-12-05 | **Status:** Accepted

### Context
The brief asks for an HTML/CSS/JavaScript Three.js game in plain JavaScript, not TypeScript, that is easy to run.

### Decision
ES modules in plain JavaScript. Three.js from npm. Vite for the dev server and the static production build. Vitest for logic tests, Playwright for browser scenarios, ESLint for linting. No typecheck step.

### Options Considered
- **Single HTML file with Three.js from a CDN:** zero install / needs the network at runtime, no tests, one huge file.
- **Vite + npm (chosen):** one `npm install`, works offline afterwards, modules stay small and testable / needs Node to build.

### Consequences
`dist/` is a static site. The template's `npm run typecheck` does not exist.

## ADR-002: Game rules are pure and emit events

**Date:** 2026-12-05 | **Status:** Accepted

### Context
A WebGL game is hard to test if rules are tangled with rendering.

### Decision
Everything in `src/game/` is free of DOM and Three.js. `updateGame(game, input, dt)` mutates a plain state object and returns a list of events. Rendering, audio, haptics and HUD react to events. Randomness comes from a seeded generator.

### Consequences
Rules run in Node under Vitest (about 99% line coverage). New feedback means adding an event, not reading game internals from the UI.

## ADR-003: Furniture as data, box collision, grid navigation

**Date:** 2026-12-05 | **Status:** Accepted

### Context
The cat must walk under tables, jump onto surfaces at many heights, and share the floor with mice and another cat that must not get stuck.

### Decision
The flat is described as data (boxes, cylinders, spheres with colours). The same data builds the meshes, the axis-aligned collision boxes, and a 25 cm floor grid for A* pathfinding. The player uses swept box collision with a small automatic step-up; mice and the rival follow grid paths.

### Options Considered
- **Physics engine:** general / heavy for phones, harder to make deterministic.
- **Hand-placed waypoints for AI:** cheap / breaks whenever furniture moves.

### Consequences
Moving furniture is a one-line data change. Round objects have square footprints. Agents never get stuck, but only walk on the floor.

## ADR-004: Browser scenarios use new-headless Chromium and the lowest quality

**Date:** 2026-12-05 | **Status:** Accepted

### Context
Two problems appeared when running Playwright headless. The old headless shell stalls keyboard input for seconds while the pointer is locked and does not release the lock. Software WebGL renders the full-quality scene at about 5 frames per second.

### Decision
Playwright uses `channel: 'chromium'` (new headless mode), where pointer lock behaves as in a normal window. Scenarios pass `quality=low`, except one desktop test that renders at full quality.

### Consequences
`npm run e2e` needs the full Chromium build (`npx playwright install chromium`). Shadows and anti-aliasing are only exercised by one scenario and by manual screenshots.

## ADR-005: Automatic quality steps and simulation catch-up

**Date:** 2026-12-05 | **Status:** Accepted

### Context
Phones vary widely, and a slow frame rate also slowed game time because each frame advanced at most 50 ms.

### Decision
The renderer measures frame rate and steps down (lower pixel ratio, then no shadows) while it stays under 24 fps; it never steps back up. The loop runs up to two 50 ms simulation steps per frame, so game time keeps pace down to 10 fps.

### Consequences
No settings menu is needed. A device that is only briefly slow stays at the lower quality until the page reloads.

## ADR-006: One continuous world in three zones, with storeys

**Date:** 2026-12-05 | **Status:** Accepted

### Context
The game grew from one flat to a home flat, a yard and an upstairs flat joined by cat flaps and stairs. The cat has to walk between them; mice and Biscuit navigate on a 2D floor grid.

### Decision
Everything shares one coordinate space and one list of box colliders, so the player's physics needs no notion of "level": cat flaps are real holes in walls, stairs are rows of low boxes climbed by the existing step-up rule (plus a small snap-down so walking downstairs stays grounded). `zoneAt(x)` names the zone (`home`, `yard`, `upper`) from the x coordinate alone, which is possible because the three sit side by side. Each storey that has mice gets its own navigation grid (`buildNavGrid(colliders, bounds)`), its own mouse holes and its own random stream, so adding the upstairs flat did not change how a seeded round plays out at home.

### Options Considered
1. **Separate scenes with a transition at each flap** — simpler culling, but it is a teleport, which the brief ruled out.
2. **3D navigation mesh** — would let mice use stairs; far more code than two grids for no visible gain.

### Consequences
Biscuit and the fight stay in the home flat. While the player is in the yard or upstairs he sits by the inside of the flap and his encounter timer does not run, so the befriend/fight choice is only ever put face to face and a fight always starts with its full time limit (an earlier build forced the choice after 18 s wherever the player was, which could lose a fight from upstairs). Leaving the flat during a fight the player chose does not stop its clock: walking out is a forfeit. Mice never change floor. Hidden colliders (`barrier`, ceiling slabs) stop the cat jumping over fences or onto a roof.

## ADR-007: Per-zone drawing and a small pool of moving lights

**Date:** 2026-12-05 | **Status:** Accepted

### Context
The world roughly tripled in size, and phones were already the limit. Three.js forward lighting costs every lit pixel once per light.

### Decision
Static geometry is merged into a handful of meshes per zone. The yard is always drawn; of the two flats only the one on the cat's side of the yard's midline is drawn. Twelve lamps exist as data, but only a pool of four point lights exists in the scene; a few times a second they move to the lamps nearest the cat. One shadow-casting sun follows the cat with a small, snapped shadow frustum. Sky, sun colour, ambient level and lamp strength are blended from three keyframes by how much of the round has gone (afternoon to golden evening). Sunbeams and the vignette are unlit quads and CSS, not lights.

### Consequences
Draw calls and light count stay roughly where they were for one flat. From the yard you can see into only the nearer flat's flap. Lights can pop when the pool reassigns; lamps are spaced so this happens behind walls.

## ADR-008: Layout of the upstairs flat — assumptions

**Date:** 2026-12-05 | **Status:** Accepted

### Context
The upstairs flat was specified in words, from the point of view of a cat coming in through the flap. Several positions were ambiguous.

### Decision
The flap is in the flat's east wall and the hallway runs west from it. "Left" and "right" are as seen walking in. The reading built is:

| Described | Built as |
| --- | --- |
| Small galley kitchen with sink and window, to the left on entering | Open archway on the left (south) just inside the flap; worktops down both sides, sink on the east run under a window that looks out over the yard |
| Hallway ahead, two doors on the left | First door: a bathroom (invented — the description names no room for it). Second door: the smaller bedroom |
| Immediately open door on the right into the living room | Doorway on the right (north), opposite the kitchen arch |
| L-shaped sofa to the left; bookshelf and TV ahead; table and French windows to the left | Sofa against the door wall, running west from the door then north; bookshelf and TV on the far (north) wall; dining table in the west half; French windows at the west end of the north wall, i.e. ahead-left |
| At the end of the main corridor, stairs down to a closed front door | A stairwell on the right (north) at the corridor's west end, descending north to a ground-floor door that never opens |
| Large messy bedroom at the corridor end, cabin bed to the left | Door in the corridor's end wall; cabin bed in the left (south-west) corner |
| Opposite the stairs, a door to another messy bedroom: world map on the wall to the right, single bed on the right, window to the left, computer table on the wall left of the door | Door on the south side facing the stairwell. Entering (heading south): bed and map on the right-hand (west) wall, window in the far wall's left half, computer table against the door wall to the left of the door |

Doors other than the front door are open doorways: a cat cannot work a handle. The outside staircase rises 3 m in 23 treads along the neighbours' wall, which makes the yard 4.2 m wide.

### Consequences
If the real flat differs, rooms are data in `src/game/layout/upper-*.js` and can be moved without touching game rules; `tests/unit/world.test.js` will say which doorways or spots stop being reachable.

## ADR-009: Rewards that cannot be farmed

**Date:** 2026-12-05 | **Status:** Accepted

### Context
Puzzles, naps and exploration add repeatable-looking actions to a score attack.

### Decision
Every such reward is tied to a flag on the thing itself: a zone's first visit, a nap spot's `found` and `napped`, each mug's `paid`, a puzzle's `solved`. Repeating the action still works and still gets feedback ("you have already napped here"), but awards nothing. Puzzles reset themselves rather than fail (mugs wobble back, the mat replays, the yarn rolls out of corners), so none can be lost. These awards do not feed the combo multiplier.

### Consequences
The maximum score is finite and the 600-point goal can be reached several ways. Tests assert the second attempt pays nothing for each reward type.

## ADR-010: Browser scenarios act on game state, not on wall-clock time

**Date:** 2026-12-05 | **Status:** Accepted

### Context
Two scenarios failed intermittently on hosted CI and never locally. "Jumps up onto furniture" held the forward key for a fixed 250 ms; when the runner simulated slower than real time the cat let go before reaching the sofa. The colour count read the WebGL canvas from a later animation frame and sometimes saw a cleared buffer (one colour).

### Decision
Scenarios hold keys until the game reports the outcome, and long walks are steered in a closed loop from the cat's reported position with real key, mouse and touch events. The colour check asks the game to draw and read back a frame in one task (`sampleColours` on the test hook). Retries stay at zero and no assertion was loosened.

### Consequences
A slow runner takes longer instead of failing. The fixes are verified locally only; hosted CI has not been run on this branch because nothing was pushed.

## ADR-011: Gary is an action-button character, not a second rival

**Date:** 2026-12-05 | **Status:** Accepted

### Context
The upstairs flat needed a resident cat who cannot be fought, can be playfully knocked over, and can be brought gifts — on desktop and touch, without disturbing Biscuit, the puzzles or naps.

### Decision
Gary has his own module (`src/game/gary.js`) and shares nothing with `rival.js`: no health, no states that hurt the player, no movement. He and his gifts reuse the existing action control through one function, `garyOption()`, which both the rules and the on-screen prompt read, so what the button says is what it does. The order is eat, then mug, then Gary or a gift, then pounce; a unit test keeps Gary and every gift at least 1.2 m from food, nap spots and puzzle pieces so one press never has two meanings. A pounce that lands on Gary only rolls him over. How far over he is (`gary.roll`, 0 to 1) is game state; the renderer turns it into the drawn pose and reports the drawn angle to the browser tests.

Rewards follow ADR-009: the first flop, each gift on delivery, and the full set each pay once and never touch the combo. Picking a gift up pays nothing, a given gift cannot be picked up again, and gift points rise with the distance it has to be carried. A swipe from Biscuit sends a carried gift back to where it was found.

Biscuit was already described as "the ginger tom from next door", so Gary is made different by build rather than by colour alone: about twice as wide, loaf-shaped, deeper marmalade with a cream belly and white paws, a purple collar with a bell, eyes shut unless he is rolled over, and his own name tag. The two never share a room.

### Consequences
No new buttons or keys. Browser tests can assert the roll from what was drawn. Gary is scenery for mice and for collision: they and the player pass through him.

Gary is only drawn from places with a line of sight to him: his own storey, no further east than his bedroom's east wall. Drawing him everywhere made an existing scenario (jumping onto the upstairs sofa) land on the backrest about one run in three when two browsers shared the machine, although steady frame rate was unchanged; hiding only his model restored the previous behaviour exactly (0 of 30 against 10 of 30). The likely cause is his materials' first draw landing mid-jump, but that was not proven. His name tag, which is drawn over walls, shows within 6 m only.

## ADR-012: The world map is sized from the wall, and checked on screen

**Date:** 2026-12-05 | **Status:** Accepted

### Context
The map in the small bedroom was a 1.9 m by 1.0 m poster. It was asked to take up most of its wall.

### Decision
The map now runs from the edge of the open door to the corner and from just above the bed to just under the ceiling: 2.52 m by 1.94 m, which is 73% of the wall's length, 75% of its height and 54% of its whole area (the remainder is mostly behind the open door and the bed). Its parts carry a `tag` so tests can find them. A browser test projects the map and the wall onto the screen and classifies the pixels inside the map as sea or land, using a new `inspect` call on the test hook.

### Consequences
The map is still built from boxes, so the continents are blocky.

## ADR-013: Touch walks stop, look and stride; arrival means standing still

**Date:** 2026-12-05 | **Status:** Accepted

### Context
Two phone scenarios kept failing on hosted CI (run 47543649581) and on one shared CPU locally: the stair climb found the cat one tread low (2.75 m, not 3 m), and the walk to Gary ended with the action button saying Pounce instead of Give. The touch walker of ADR-010 read the cat's position over the DevTools protocol while the joystick stayed pushed. Three things were wrong with it. It decided while moving: with frames 100 ms of game time apart and several protocol round trips per look, the cat ran up to a metre between looks, overshot waypoints and doubled back. It counted a waypoint as reached while still moving, or after merely brushing past it. And it believed a touch had been acted on as soon as it was acknowledged, although the page handles the move on a later frame, so it steered from a stale heading. Separately, the Gary route asked for the default 0.25 m arrival at a spot only 0.14 m inside Gary's reach, so even a clean stop could be out of reach.

### Decision
The walker (`tests/helpers/touch-route.js`, hands in `tests/scenarios/touch-walker.js`) now does what a careful player does: stop, look, turn on the spot, walk one straight stride, stop again. A waypoint is reached only when the cat stands still inside its radius. The joystick is analogue, so speed falls with the distance left. The end of a stride is judged inside the page, once per frame, and the hands measure in game time how late their let-go lands and let go that much earlier next time. The page is watched (joystick knob drawn back at centre, look finger's lift handled and a frame run) before a reading is trusted. Timeouts inside the walker count game seconds. The route to Gary asks for a 0.1 m stop. All input is still real touch events; no assertion, tolerance, retry or gate was loosened. The steering is browser-free, so `tests/unit/touch-route.test.js` walks the same routes through `updateGame()` with hands up to 0.8 s late and unevenly late. `src/input/touch.js` exports its stick mapping (`readStick`) so tests and game share it.

### Consequences
Touch walks take more game time (about 46–49 s for the stair route) but less wall-clock time under load, because fewer protocol round trips are needed. On one CPU with two workers the hands were measured up to 0.4 s of game time late; the walker is tested to twice that. The keyboard walker still decides while moving and still accepts brushing past a waypoint; it has not failed on CI, and was left alone.

## ADR-014: Mischief shares the action control; comfort settings live outside the game rules

**Date:** 2026-12-05 | **Status:** Accepted

### Context
A polish pass asked for more cat-like things to do, clearer guidance for new players and more comfortable controls on phone and desktop, without disturbing Biscuit, Gary, the puzzles, naps or the world, and without new performance cost.

### Decision
Knocking things off ledges and scratching posts are one module (`src/game/mischief.js`) that follows ADR-011: a single `mischiefOption()` is read by both the rules and the prompt, and the action order is eat, mug, Gary or gift, knock, scratch, pounce. A thing can only be batted by a cat standing on the surface it stands on (paws down, 0.25 m height tolerance), so nothing on a table can swallow a pounce made from the floor or be clipped in mid-jump. A unit test keeps every knockable further from the red dot's stops, the gifts and the mugs than the two reaches added together, and checks each one stands on a real surface with standing room beside it and open air beyond its edge. No furniture was added or moved: knockables are not colliders and the posts are existing furniture, so the navigation grids, and therefore the seeded behaviour of mice and Biscuit, are unchanged. Rewards follow ADR-009: each thing once, each post once, one bonus.

A finished post rests for 20 s and gives nothing while the zoomies last, so beside a post the action is a pounce again after at most three presses. Neither knocking nor scratching is offered during the fight with Biscuit, so a swipe at him beside the cat tree or from a table is always a swipe; and a post is not offered while a mouse is within 1.5 m, closer than a mouse lets a cat it can see come, so a chase past the cat tree is never interrupted. (Both rules came out of the second-pass review.) The zoomies multiply walking and sprinting speed by 1.4 for 10 s; nothing else changes.

Coach tips (`src/ui/coach.js`) and settings (`src/ui/settings.js`) are pure and unit-tested, and sit in `src/ui/` because they are about the player's hands, not the cat. Look speed and inversion are applied in one place, `controls.look.turn`, so mouse, arrow keys and touch all obey them; the defaults leave every gesture numerically unchanged. The left-handed layout is CSS only (a class on `<body>`). Finishing the lessons switches the tips setting off, so the checkbox always says what will happen; ticking it starts them again.

The quest line was left as it was (hidden once the red dot is caught). Pointing it at the nearest knockable was tried and removed: it overturned an existing acceptance scenario and added a permanent HUD row on phones for little gain over the markers, the first-knock toast and the pause notebook.

### Consequences
One new HUD chip (knocked-off count) plus a short zoomies chip; in landscape the fixed counters are kept on one line each so six fit above the joystick. On sideways phones the coach tip sits under the pause button, the only free corner in either hand. Rendering adds nine small models, twelve sprites and a CSS-only speed-streak overlay; no lights, no per-frame allocation. The pause notebook grew from six lines to eight, and the expedition scenario's count was updated to match.

Not done: the left-handed layout does not move the pause and mute buttons; there is no hold-to-run toggle or text-size setting. On a sideways phone in the left-handed layout the chip column can reach the nap button if the zoomies, combo, friend and carry chips all show at once (drawn over each other only; taps still land).

## ADR-015: The litter tray pays for snacks eaten, and nothing else

**Date:** 2026-12-06 | **Status:** Accepted

### Context
A "take a poo" feature was asked for: funny, with a real consequence, player-triggered on keyboard and touch, impossible to farm, never crude, and not in the way of anything that already works.

### Decision
`src/game/litter.js` follows ADR-011 and ADR-014: one `litterOption()` is read by both the rules and the prompt, and it comes last in the action order (eat, mug, Gary or gift, knock, scratch, litter, pounce) except that business already under way outranks everything. The only thing it pays for is snacks eaten since the last visit (4 points each, at least two needed), so the supply of food is the ceiling: with sixteen snacks, three first-use bonuses, one all-spots bonus and a bury bonus per visit, a whole round of diligent tray use comes to 162 points at most, and a unit test holds it to that. An empty cat in a tray can only dig, for nothing, at most once every 0.6 s, with the explanation shown at most once every 12 s.

The visit is three beats: hold still for 2.4 s (moving, jumping, a swipe from Biscuit or a fight starting is "stage fright": nothing scored, nothing lost); then either three kicks to bury it (bonus) or walk off and leave it, which puts that spot out of use for 40 s; then eight seconds of the existing zoomies either way, never stacked on a longer burst. A thumb still on the stick for the first 0.35 s is ignored, so starting on a phone does not cancel itself. It cannot be started mid-air, asleep or during the fight.

Two trays were added as furniture that is not solid, so colliders and navigation grids, and therefore the seeded behaviour of mice and Biscuit, are unchanged (as in ADR-014). The third spot is the existing flower planter, which stays a nap spot: with a full tummy `E` does one thing there and `Q` the other. Nothing is drawn but flying litter or soil, sparkles, a small mound where something was buried and wisps over a spot left unburied; the first-person view squats, trembles and narrows its eyes. With reduced motion the camera effects are off.

### Consequences
One HUD chip, shown only when there is something to do about it; a marker over the spots only then; the pause notebook gains a line only then, so its length is unchanged for a cat that has not eaten. Rendering adds twelve boxes to the merged static geometry, three small meshes and three sprites. `g.stats.zoomies` still counts only scratching-post bursts.

Not done: mice and Biscuit do not react to an unburied spot; there is no first-play coach lesson for it (the "nature calls" message says where the tray is).

## ADR-016: Notifications live in a measured rail on the left

**Date:** 2026-12-06 | **Status:** Accepted

### Context
Messages were centred under the clock and score lines floated up the middle of the view, over the thing the player was looking at. They were to move to the left without landing on the left-hand HUD, the touch controls (which swap sides in the left-handed layout and float under the thumb) or the action prompt.

### Decision
One rail (`#notice-rail`) holds three lanes: warnings, messages, score lines. No fixed CSS position works in every layout, because the HUD's height changes as chips and trackers come and go, so the rail is placed by measurement: `placeRail()` in `src/ui/notice-layout.js` is pure and unit-tested, and takes the rectangles of the HUD parts, the prompt, the controls and a keep-out square round the reticle. It walks down a left-hand column and takes the first gap tall enough to read in, else the tallest. On a phone held sideways the column is the one under the score panel, the only clear one in either hand. `src/ui/notices.js` re-measures only when something changes (a `ResizeObserver` on the HUD, window resize, the prompt changing, touch mode or handedness changing, the joystick being pressed or released), never per frame, and a pending placement is flushed before anything is fitted, because the game loop can raise a message in the same frame as a layout change.

Messages queue (`src/ui/toast-queue.js`, pure): two at once where there is room and one otherwise, each on screen for a time that grows with its length (3.6 s to 7.5 s), and a newcomer waits until the oldest has had 1.2 s before replacing it. Before this, a third message wiped out the first at once. Warnings that cannot wait (`urgent` on the event's feedback) go to their own lane at the top, replace each other immediately, and sit in a `role="alert"` region; ordinary messages stay in the polite `role="status"` region. The rail has `overflow: hidden` and a maximum height, and if a message will not fit, the oldest makes way, so it cannot spill onto a control. Cards leave without a fade: one on its way out would still be taking up room.

The cat-flap decision is still a modal dialog in the middle of the screen, and the action prompt stays under the reticle: it says what the button under the thumb will do right now, and belongs where the eyes are.

### Consequences
On an upright phone the HUD usually leaves no readable gap above the reticle, so the rail sits below it, above the joystick: lower left rather than upper left. Touch controls are later in the page than the HUD, so in the worst case a control is drawn over a message, never the other way round.

Not done: the action prompt and the first-play coach tip were not moved. `src/ui/feedback.js` (413 lines) and `src/render/view.js` (404) are now just over the 400-line "should split" guideline.

## Quick Reference

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| 001 | Plain JavaScript, Three.js and Vite | Accepted | 2026-12-05 |
| 002 | Game rules are pure and emit events | Accepted | 2026-12-05 |
| 003 | Furniture as data, box collision, grid navigation | Accepted | 2026-12-05 |
| 004 | Browser scenarios use new-headless Chromium and the lowest quality | Accepted | 2026-12-05 |
| 005 | Automatic quality steps and simulation catch-up | Accepted | 2026-12-05 |
| 006 | One continuous world in three zones, with storeys | Accepted | 2026-12-05 |
| 007 | Per-zone drawing and a small pool of moving lights | Accepted | 2026-12-05 |
| 008 | Layout of the upstairs flat — assumptions | Accepted | 2026-12-05 |
| 009 | Rewards that cannot be farmed | Accepted | 2026-12-05 |
| 010 | Browser scenarios act on game state, not on wall-clock time | Accepted | 2026-12-05 |
| 011 | Gary is an action-button character, not a second rival | Accepted | 2026-12-05 |
| 012 | The world map is sized from the wall, and checked on screen | Accepted | 2026-12-05 |
| 013 | Touch walks stop, look and stride; arrival means standing still | Accepted | 2026-12-05 |
| 014 | Mischief shares the action control; comfort settings live outside the game rules | Accepted | 2026-12-05 |
| 015 | The litter tray pays for snacks eaten, and nothing else | Accepted | 2026-12-06 |
| 016 | Notifications live in a measured rail on the left | Accepted | 2026-12-06 |
