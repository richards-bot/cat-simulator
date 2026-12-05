import { describe, expect, it } from 'vitest';

import { MOUSE } from '../../src/game/config.js';
import { buildColliders, mouseHoles } from '../../src/game/layout/index.js';
import { createMouse, updateMouse } from '../../src/game/mice.js';
import { buildNavGrid, isFree } from '../../src/game/nav.js';
import { createRng } from '../../src/game/rng.js';

const grid = buildNavGrid(buildColliders());
const DT = 1 / 60;

function setup(seed = 3) {
  const rng = createRng(seed);
  const mouse = createMouse(1, mouseHoles[0], grid, rng);
  return { rng, mouse };
}

function run(mouse, world, seconds, eachFrame) {
  const events = [];
  for (let i = 0; i < seconds / DT; i += 1) {
    events.push(...updateMouse(mouse, world, DT));
    eachFrame?.();
  }
  return events;
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

describe('mice', () => {
  it('spawn on open floor next to their hole', () => {
    for (const hole of mouseHoles) {
      const mouse = createMouse(1, hole, grid, createRng(1));
      expect(isFree(grid, mouse.x, mouse.z)).toBe(true);
      expect(distance(mouse, hole)).toBeLessThan(1);
    }
  });

  it('wander around the flat without entering furniture', () => {
    const { rng, mouse } = setup();
    const start = { x: mouse.x, z: mouse.z };
    const farCat = { x: 6, y: 0, z: 4 };
    let travelled = 0;
    let last = { ...start };
    run(mouse, { grid, rng, player: farCat }, 30, () => {
      expect(isFree(grid, mouse.x, mouse.z)).toBe(true);
      travelled += distance(mouse, last);
      last = { x: mouse.x, z: mouse.z };
    });
    expect(mouse.state).toBe('wander');
    expect(travelled).toBeGreaterThan(3);
  });

  it('notice a cat on the floor and run away from it', () => {
    const { rng, mouse } = setup();
    const cat = { x: mouse.x + 1.2, y: 0, z: mouse.z + 0.6 };
    const before = distance(mouse, cat);
    const events = run(mouse, { grid, rng, player: cat }, 2);
    expect(events.filter((e) => e.type === 'mouseAlert')).toHaveLength(1);
    expect(mouse.state).toBe('flee');
    expect(distance(mouse, cat)).toBeGreaterThan(before + 1.5);
  });

  it('freeze for a startled beat before bolting', () => {
    const { rng, mouse } = setup();
    const cat = { x: mouse.x + 1.2, y: 0, z: mouse.z + 0.6 };
    const spot = { x: mouse.x, z: mouse.z };
    run(mouse, { grid, rng, player: cat }, MOUSE.startleTime - 0.05);
    expect(mouse.state).toBe('flee');
    expect(distance(mouse, spot)).toBe(0);
    run(mouse, { grid, rng, player: cat }, 0.5);
    expect(distance(mouse, spot)).toBeGreaterThan(0.5);
  });

  it('do not see a cat perched high above them', () => {
    const { rng, mouse } = setup();
    const cat = { x: mouse.x + 0.8, y: MOUSE.sightHeight + 0.2, z: mouse.z };
    const events = run(mouse, { grid, rng, player: cat }, 2);
    expect(events).toHaveLength(0);
    expect(mouse.state).toBe('wander');
  });

  it('calm down again once the cat is far away', () => {
    const { rng, mouse } = setup();
    const cat = { x: mouse.x + 1, y: 0, z: mouse.z };
    run(mouse, { grid, rng, player: cat }, 0.5);
    expect(mouse.state).toBe('flee');
    run(mouse, { grid, rng, player: { x: 6.5, y: 0, z: 4.5 } }, 3);
    expect(mouse.state).toBe('wander');
  });

  it('run faster when fleeing than when wandering', () => {
    expect(MOUSE.fleeSpeed).toBeGreaterThan(MOUSE.wanderSpeed * 2);
  });
});
