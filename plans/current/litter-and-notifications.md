# Task: The litter tray, and notifications on the left

Bead: cat-7ts | Spec source: `openspec/specs/cat-simulator/spec.md` (The litter tray; Notifications keep to the left)

## Goal

Two changes to the existing game. Move in-game notifications out of the middle of the screen to the left, clear of the HUD, the touch controls in portrait and landscape and the left-handed layout, with urgent warnings still seen at once and the cat-flap decision still usable. Add a "take a poo" feature that is funny, has a real reward and consequence, is triggered by the player on keyboard and touch, cannot be farmed and shows nothing crude. Gary, gifts, Biscuit, puzzles, naps, mischief, settings and phone performance stay as they are.

## Done when

- [x] Messages, warnings and score lines share one rail on the left, placed by measurement in every layout (ADR-016)
- [x] Messages queue instead of wiping each other out; reading time grows with length; warnings jump the queue and are announced assertively
- [x] The rail never covers a HUD part, the prompt, the reticle or a touch control, and moves off the floating joystick
- [x] Three litter spots; snacks fill the tummy; go, hold still, bury or leave; points per snack; zoomies; airing (ADR-015)
- [x] Same action control on desktop (`E` / click) and touch (button reads Go, Wait, Bury, Dig)
- [x] Safeguards: points only from snacks eaten, first-use and all-spots bonuses once, throttled digging, capped total proved by a test
- [x] No colliders added, so seeded mice and Biscuit behave as before
- [x] Unit, integration and real-input browser tests on desktop and phone, including left-handed and landscape; existing suites still pass

## Not done / follow-ups

- Nothing was pushed or deployed. Hosted CI, physical phones, Safari and Firefox remain unverified.
- The action prompt and the coach tip stay where they were (see ADR-016).
- `tests/scenarios/expedition.spec.js` "jumps onto the L-shaped sofa" releases a held key on wall-clock timing and fails on a loaded machine, on the commit before this work as well; it was left as it is and has its own bead (cat-umz).
- Open bead cat-clh (gate Pages deployment on browser tests) is untouched.
