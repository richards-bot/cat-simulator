# Project Specification

> Status: Implemented (v4: litter tray, notifications on the left) | Updated: 2026-12-06

## Summary

Whiskers at Home is a first-person 3D cat simulator that runs in desktop and mobile browsers. The player explores a furnished flat as a cat, eats food, catches mice, and must choose to befriend or fight a rival cat that enters through the cat flap. The same cat flap leads out to a yard, up an outside staircase and into a second flat, with four puzzles and thirteen unusual nap spots along the way. Being a cat is rewarded too: nine things sit too near an edge and can be batted off, and three scratching posts set off the zoomies. A round is an 8-minute score attack with a 600-point target.

Detailed requirements and scenarios: `openspec/specs/cat-simulator/spec.md`.

## Success Criteria

- [x] Playable start to finish on desktop (keyboard + mouse) and on touch screens
- [x] Movement and looking work at the same time on touch (two fingers)
- [x] Both rival branches work and lead to different play and different scoring
- [x] Clear objective, score, end-of-round result and replay
- [x] Game rules covered by automated tests; critical flows covered by browser scenarios
- [x] The cat walks from the home flat to the upstairs flat and back with no teleports, on desktop and touch
- [x] Puzzles are solvable, explain themselves, and cannot be farmed; nap spots pay once each
- [x] Knocking things off and scratching work with the one action control on desktop and touch, explain themselves, and pay once each
- [x] A first-time player is told how to look, walk, jump and act; look speed, inverted look and a left-handed touch layout can be set and are remembered
- [x] The cat can do its business at three litter spots with the one action control on desktop and touch; it pays only for snacks eaten and cannot be farmed
- [x] Notifications sit on the left, clear of the middle of the view, the HUD and the touch controls in every layout; urgent ones are shown at once

## Scope

**In:** home flat (living room, kitchen, bedroom), yard with outside stairs, upstairs flat (hall, galley kitchen, living room, bathroom, two bedrooms, inside stairs to a closed front door), two working cat flaps, jumping and climbing, 16 food items, roaming mice on both floors, one rival encounter with two branches, four puzzles, 13 nap spots, nine things to knock off ledges, three scratching posts and the zoomies, first-play coach tips, comfort settings, exploration bonuses, scoring with combos, time-of-day lighting, HUD, synthesised sound, haptics, best-score memory.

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
| FR17 | Nine things to knock off ledges; each falls and scores once, bonus for all | `src/game/mischief.js`, `src/game/layout/spots.js`, `src/render/mischief-props.js` |
| FR18 | Three scratching posts; three rakes start a ten-second speed burst (zoomies) | `src/game/mischief.js` |
| FR19 | First-play coach tips, one at a time, cleared by doing | `src/ui/coach.js` |
| FR20 | Comfort settings: look speed, inverted look, left-handed touch layout, tips; remembered | `src/ui/settings.js`, `src/ui/settings-panel.js` |
| FR21 | Litter tray: snacks fill the tummy; hold still at one of three spots, then bury it or leave it; points per snack, zoomies afterwards | `src/game/litter.js`, `src/ui/feedback-litter.js`, `src/render/litter-props.js` |
| FR22 | Notification rail on the left: queued messages, urgent warnings first, placed clear of HUD, prompt, reticle and touch controls | `src/ui/notice-layout.js`, `src/ui/toast-queue.js`, `src/ui/notices.js`, `src/styles/notices.css` |

## Non-Functional

- Plain JavaScript, no TypeScript.
- No network calls at runtime; no assets beyond the bundled code.
- Draw calls kept low by merging static geometry; quality steps down automatically on slow devices.
- Accessibility: real buttons with labels, visible focus, keyboard-only play, live region for messages, `prefers-reduced-motion` respected, touch targets ≥ 44 px.

## Verification

| Level | Tool | What it covers |
| --- | --- | --- |
| Unit | Vitest | Physics, navigation, mice, rival, scoring, feedback text, world geometry (doorways, stairs, flaps, reachable furniture, food and nap spots), naps, puzzles, mischief (reach, one-off rewards, placement of every knockable and post), zoomies speed, coach lessons, settings clamping, the litter tray (tummy, stage fright, burying or leaving, airing, bonuses, the ceiling on what it can ever pay, placement of every spot), litter prompts and messages, where the notification rail goes for desktop, portrait, landscape and either hand, the message queue |
| Integration | Vitest | Whole-game rules through `updateGame()`: eating, hunting, both rival branches, round end; an on-foot expedition out of the flap, up the stairs, through every upstairs room, down to the front door and home again; Biscuit waiting by the flap while the cat is out, then both choices face to face; all four puzzles solved on foot from the start with control input only, over several seeds; the coffee-table remote knocked off and the cat tree scratched on foot from the start, over several seeds; two snacks eaten and the litter tray used and buried on foot from the start, over several seeds |
| Scenario | Playwright (Chromium, software WebGL) | Desktop: start, WASD/mouse/arrow look, jump, furniture, eat, catch, pause, cat flap, befriend, fight (win and getting hit), game over, replay, best score; keyboard-and-mouse walk following the red dot out of the flap, up the stairs, into the upstairs flat and home; every upstairs doorway and the inside stairs; sofa jump upstairs; naps (score once, repeat, interrupted, ordinary floor); mugs, dance mat and yarn puzzles; the same three reached and solved on foot from the Play button with no teleport; Biscuit waiting by the flap for a cat in the yard; pause notebook; from the Play button with keys only: onto the coffee table, eat, knock the remote off; scratch the cat tree three times and outrun a sprint; coach tips cleared one by one with real input and staying off after a reload; look speed and inverted look measured from mouse movement, set by keyboard, remembered; the litter tray by keyboard (walk there, go, bury, zoomies, digging pays nothing), stage fright, leaving it and the end-of-day line, the flower planter and the pause notebook; a rush of notifications staying on the left under the HUD, live regions, reduced motion, and the cat-flap decision with a warning showing. Mobile (Pixel 7 profile, portrait and landscape): layout, touch targets, two-finger move + look, jump/action buttons, choice, pause, replay; two-thumb walk out of the flap, upstairs and back out; nap button; bat button; two-thumb walk to the cat tree, three taps to scratch, zoomies; Knock off button; coach tip wording and fit; left-handed layout (positions, 44 px targets, no overlap, two-thumb play, remembered) in portrait and landscape; the litter tray by two-thumb walk and taps, stage fright by joystick, and Go / Bury in landscape left-handed; a rush of notifications clear of the HUD and every control in portrait and landscape, right- and left-handed, with the controls still working, the rail moving off the floating joystick, and the cat-flap decision usable |

Not verified: physical phones, Safari, Firefox, real GPUs, sound output (the audio code runs, but nothing listens to it in tests).
