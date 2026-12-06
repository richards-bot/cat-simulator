# Project Context

## Identity

- **Name:** 3d Cat Simulator
- **Mission:** A playful first-person 3D cat simulator that runs in any modern desktop or mobile browser.
- **Target Users:** Casual players on phones and laptops who want a few minutes of fun without installing anything.

## Status

- **Phase:** Initial Dev (v1 playable)
- **Codebase:** Greenfield
- **Test Coverage:** Comprehensive for game rules; scenario coverage for critical browser flows

## Technical Context

- **Languages:** JavaScript (ES modules), HTML, CSS — no TypeScript
- **Frameworks:** Three.js; Vite, Vitest, Playwright, ESLint for tooling
- **Data Stores:** Browser localStorage (best score, mute setting)
- **External Services:** None

## Constraints

- Plain JavaScript only.
- Must work with touch (simultaneous move + look) and with keyboard/mouse.
- No runtime network dependencies; not deployed or published.
- Game rules in `src/game/` stay free of DOM and Three.js.

## Domain Terminology

| Term | Definition |
|------|------------|
| Part | One piece of furniture geometry in the layout data (box, cylinder, cone or sphere) |
| Collider | Axis-aligned box the player cannot pass through |
| Nav grid | 25 cm floor grid used by mice and the rival for pathfinding |
| Pounce | The forward lunge that catches mice and hits the rival |
| Ambush | A pounce started from furniture; scores a bonus |
| Combo | Multiplier built by scoring again within 6 seconds |
| Rival | Biscuit, the cat who comes in through the cat flap |
| Boost | 30 seconds of double points after winning the fight |
| Event | Plain object returned by `updateGame()` describing something that happened |
