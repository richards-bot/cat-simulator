# Project Specification

> Status: Implemented (v1) | Updated: 2026-12-05

## Summary

Whiskers at Home is a first-person 3D cat simulator that runs in desktop and mobile browsers. The player explores a furnished flat as a cat, eats food, catches mice, and must choose to befriend or fight a rival cat that enters through the cat flap. A round is a 3½-minute score attack with a clear target.

Detailed requirements and scenarios: `openspec/specs/cat-simulator/spec.md`.

## Success Criteria

- [x] Playable start to finish on desktop (keyboard + mouse) and on touch screens
- [x] Movement and looking work at the same time on touch (two fingers)
- [x] Both rival branches work and lead to different play and different scoring
- [x] Clear objective, score, end-of-round result and replay
- [x] Game rules covered by automated tests; critical flows covered by browser scenarios

## Scope

**In:** one flat (living room, kitchen, bedroom), jumping and climbing, 10 food items, roaming mice, one rival encounter with two branches, scoring with combos, HUD, synthesised sound, haptics, best-score memory.

**Out:** multiple levels, saving mid-round, multiplayer, gamepad, real 3D model/audio assets, deployment.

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

## Non-Functional

- Plain JavaScript, no TypeScript.
- No network calls at runtime; no assets beyond the bundled code.
- Draw calls kept low by merging static geometry; quality steps down automatically on slow devices.
- Accessibility: real buttons with labels, visible focus, keyboard-only play, live region for messages, `prefers-reduced-motion` respected, touch targets ≥ 44 px.

## Verification

| Level | Tool | What it covers |
| --- | --- | --- |
| Unit | Vitest | Physics, navigation, mice, rival, scoring, feedback text |
| Integration | Vitest | Whole-game rules through `updateGame()`: eating, hunting, both rival branches, round end |
| Scenario | Playwright (Chromium, software WebGL) | Desktop: start, WASD/mouse/arrow look, jump, furniture, eat, catch, pause, cat flap, befriend, fight (win and getting hit), game over, replay, best score. Mobile (Pixel 7 profile, portrait and landscape): layout, touch targets, two-finger move + look, jump/action buttons, choice, pause, replay |

Not verified: physical phones, Safari, Firefox, real GPUs, sound output (the audio code runs, but nothing listens to it in tests).
