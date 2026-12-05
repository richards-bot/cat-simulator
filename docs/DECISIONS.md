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

## Quick Reference

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| 001 | Plain JavaScript, Three.js and Vite | Accepted | 2026-12-05 |
| 002 | Game rules are pure and emit events | Accepted | 2026-12-05 |
| 003 | Furniture as data, box collision, grid navigation | Accepted | 2026-12-05 |
| 004 | Browser scenarios use new-headless Chromium and the lowest quality | Accepted | 2026-12-05 |
| 005 | Automatic quality steps and simulation catch-up | Accepted | 2026-12-05 |
