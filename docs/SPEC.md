# Project Specification

> Status: Implemented (v2: wider world, puzzles, naps) | Updated: 2026-12-05

## Summary

Whiskers at Home is a first-person 3D cat simulator that runs in desktop and mobile browsers. The player explores a furnished flat as a cat, eats food, catches mice, and must choose to befriend or fight a rival cat that enters through the cat flap. The same cat flap leads out to a yard, up an outside staircase and into a second flat, with four puzzles and thirteen unusual nap spots along the way. A round is an 8-minute score attack with a 600-point target.

Detailed requirements and scenarios: `openspec/specs/cat-simulator/spec.md`.

## Success Criteria

- [x] Playable start to finish on desktop (keyboard + mouse) and on touch screens
- [x] Movement and looking work at the same time on touch (two fingers)
- [x] Both rival branches work and lead to different play and different scoring
- [x] Clear objective, score, end-of-round result and replay
- [x] Game rules covered by automated tests; critical flows covered by browser scenarios
- [x] The cat walks from the home flat to the upstairs flat and back with no teleports, on desktop and touch
- [x] Puzzles are solvable, explain themselves, and cannot be farmed; nap spots pay once each

## Scope

**In:** home flat (living room, kitchen, bedroom), yard with outside stairs, upstairs flat (hall, galley kitchen, living room, bathroom, two bedrooms, inside stairs to a closed front door), two working cat flaps, jumping and climbing, 16 food items, roaming mice on both floors, one rival encounter with two branches, four puzzles, 13 nap spots, exploration bonuses, scoring with combos, time-of-day lighting, HUD, synthesised sound, haptics, best-score memory.

**Out:** the rival leaving the home flat, opening doors, the street beyond the front door, saving mid-round, multiplayer, gamepad, real 3D model/audio assets, deployment.

## Requirements

| ID | Requirement | Where |
| --- | --- | --- |
| FR1 | First-person movement, jumping and collision with furniture | `src/game/physics.js` |
| FR2 | Furnished flat with reachable surfaces at several heights | `src/game/layout/` |
| FR3 | Find and eat food for points | `src/game/game-state.js` |
| FR4 | Mice that wander, notice the cat, flee, and can be caught by pouncing | `src/game/mice.js` |
| FR5 | Rival enters through a visible cat flap; explicit befriend/fight choice; distinct consequences | `src/game/rival.js` |
| FR6 | Score, combo, goal, timer, ranks, replay, best score | `src/game/scoring.js`, `src/ui/` |
| FR7 | Touch controls with simultaneous move + look; keyboard/mouse controls | `src/input/` |
| FR8 | Responsive, readable, accessible UI | `index.html`, `src/styles/` |
| FR9 | Feedback: particles, camera motion, sound, haptics, messages | `src/render/`, `src/audio/`, `src/ui/feedback.js` |
| FR10 | Connected world: yard, outside stairs, upstairs flat; walk-through cat flaps both ways | `src/game/layout/`, `src/game/physics.js` |
| FR11 | Four solvable puzzles with step-by-step feedback and one-off rewards | `src/game/puzzles/` |
| FR12 | Unusual nap spots: one reward to find, one to sleep in, no repeats | `src/game/naps.js` |
| FR13 | Atmosphere: sky, sun moving towards evening, lamps, sunbeams, fog, per-zone drawing | `src/render/sky.js`, `src/render/view.js` |
| FR14 | Gary, the upstairs cat: cannot be fought, rolls over when nudged, rights himself | `src/game/gary.js`, `src/render/gary-*.js` |
| FR15 | Five gifts to find, carry one at a time and give to Gary; each scores once on delivery | `src/game/gary.js`, `src/game/layout/spots.js` |
| FR16 | World map covering most of the small upstairs bedroom's west wall | `src/game/layout/upper-bedrooms.js` |

## Non-Functional

- Plain JavaScript, no TypeScript.
- No network calls at runtime; no assets beyond the bundled code.
- Draw calls kept low by merging static geometry; quality steps down automatically on slow devices.
- Accessibility: real buttons with labels, visible focus, keyboard-only play, live region for messages, `prefers-reduced-motion` respected, touch targets ≥ 44 px.

## Verification

| Level | Tool | What it covers |
| --- | --- | --- |
| Unit | Vitest | Physics, navigation, mice, rival, scoring, feedback text, world geometry (doorways, stairs, flaps, reachable furniture, food and nap spots), naps, puzzles |
| Integration | Vitest | Whole-game rules through `updateGame()`: eating, hunting, both rival branches, round end; an on-foot expedition out of the flap, up the stairs, through every upstairs room, down to the front door and home again; Biscuit waiting by the flap while the cat is out, then both choices face to face; all four puzzles solved on foot from the start with control input only, over several seeds |
| Scenario | Playwright (Chromium, software WebGL) | Desktop: start, WASD/mouse/arrow look, jump, furniture, eat, catch, pause, cat flap, befriend, fight (win and getting hit), game over, replay, best score; keyboard-and-mouse walk following the red dot out of the flap, up the stairs, into the upstairs flat and home; every upstairs doorway and the inside stairs; sofa jump upstairs; naps (score once, repeat, interrupted, ordinary floor); mugs, dance mat and yarn puzzles; the same three reached and solved on foot from the Play button with no teleport; Biscuit waiting by the flap for a cat in the yard; pause notebook. Mobile (Pixel 7 profile, portrait and landscape): layout, touch targets, two-finger move + look, jump/action buttons, choice, pause, replay; two-thumb walk out of the flap, upstairs and back out; nap button; bat button |

Not verified: physical phones, Safari, Firefox, real GPUs, sound output (the audio code runs, but nothing listens to it in tests).
