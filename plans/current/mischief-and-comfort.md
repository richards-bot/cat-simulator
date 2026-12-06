# Task: Mischief, zoomies, coach tips and comfort settings

Bead: cat-6x5 | Spec source: `openspec/specs/cat-simulator/spec.md` (Mischief — knocking things off; Scratching and the zoomies; First-play coaching; Comfort settings)

## Goal

Make the game more fun and easier to get into without rewriting it: more cat-like things to do with the one action control, guidance for a first-time player, and control comfort on phone and desktop. Biscuit, Gary and gifts, puzzles, naps and the world stay as they are.

## Done when

- [x] Nine things can be batted off ledges, once each, with prompt, popup, toast, HUD count, markers, sound and a visible fall
- [x] Three posts can be scratched; three rakes start a ten-second speed burst with a HUD chip and speed streaks
- [x] Same action control on desktop (`E` / click) and touch (button relabels itself); food still comes first
- [x] First-play tips for look, walk, jump and action, cleared by doing, off afterwards, switchable
- [x] Look speed, inverted look and a left-handed touch layout, on start and pause screens, remembered
- [x] No furniture or colliders added, so seeded mice and Biscuit behave as before (ADR-014)
- [x] Unit, integration and real-input browser tests on desktop and phone; existing suites still pass

## Not done / follow-ups

- Nothing was pushed or deployed. Hosted CI, physical phones, Safari and Firefox remain unverified.
- Balance: mischief and posts add up to 175 points on top of the existing ways to reach 600.
- Knocked-off things have no physics after they land; a meow button, hold-to-run and text size were considered and left out.
- Open bead cat-clh (gate Pages deployment on browser tests) is untouched.
