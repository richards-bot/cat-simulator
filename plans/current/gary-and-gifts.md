# Task: Gary, gifts and the big world map

Bead: cat-4q9 | Spec source: `openspec/specs/cat-simulator/spec.md` (Gary, the upstairs cat; Gifts for Gary; World map)

## Goal

Add Gary, the lazy fat ginger cat who lives upstairs: he cannot be fought, rolls over when nudged, and can be brought gifts. Make the world map in the small bedroom fill most of its wall.

## Done when

- [x] Gary is in the upstairs flat and looks nothing like Biscuit
- [x] Nudging or pouncing rolls him onto his back; he is drawn rolling and recovering; nothing hurts anyone
- [x] Five gifts can be found, picked up, carried one at a time and given, with popups, toasts, a HUD chip, a quest arrow and a pause-screen line
- [x] Every reward is one-off (first flop, each gift, full set); see ADR-011
- [x] Same action control on desktop (`E` / click) and touch (button relabels itself)
- [x] Biscuit's encounter, puzzles and naps unchanged; existing tests still pass
- [x] World map covers most of the wall (ADR-012)
- [x] Unit tests and browser scenarios for Gary, gifts, non-hostility and the map

## Not done / follow-ups

- Hosted CI, physical phones, Safari and Firefox are still unverified (nothing was pushed).
- Gary could get a purr sound of his own and a few more idle animations.
- Balance pass: the gifts add up to 160 points on top of the existing ways to reach 600.
