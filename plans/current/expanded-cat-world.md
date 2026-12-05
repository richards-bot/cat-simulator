# Task: Expanded cat world

Bead: cat-df7 | Spec source: `openspec/specs/cat-simulator/spec.md` (A connected world, Puzzles, Nap spots)

## Goal

Make the game bigger and more fun: better atmosphere, a yard and an upstairs flat reached on foot through the cat flaps, four puzzles, and scoring for unusual naps.

## Done when

- [x] Yard, outside stairs, upstairs flat as described (assumptions: `docs/DECISIONS.md` ADR-008)
- [x] Cat flaps, stairs, doorways, collision and furniture jumping work in 3D; return journey works
- [x] Four puzzles with clear feedback and one-off scoring
- [x] Nap spots: unique discovery and nap rewards, no farming
- [x] Round length, goal and ranks retuned for exploration (8 minutes, 600 points)
- [x] Sky, time-of-day light, lamps, sunbeams; per-zone drawing keeps it phone-friendly
- [x] Existing food, mice, Biscuit choice, scoring, desktop and touch controls preserved
- [x] Tests: world geometry, physics/navigation, puzzles, naps, on-foot round trip; browser traversal on desktop and touch
- [x] CI flakiness investigated (ADR-010)

## Not done / follow-ups

- Run the branch on hosted CI to confirm the flake fixes there.
- Try on physical phones, Safari and Firefox.
- Biscuit could follow the cat outside.
- Balance pass with real players.
