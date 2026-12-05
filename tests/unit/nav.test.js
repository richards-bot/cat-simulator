import { describe, expect, it } from 'vitest';

import { FLAP, PLAYER } from '../../src/game/config.js';
import { buildColliders, foodSpots, furniture, mouseHoles, walls } from '../../src/game/layout/index.js';
import { partBounds } from '../../src/game/layout/helpers.js';
import {
  buildNavGrid,
  cellCenter,
  findPath,
  followPath,
  isFree,
  nearestFreeCell,
  randomFreePoint,
  setPath,
} from '../../src/game/nav.js';
import { createRng } from '../../src/game/rng.js';

const colliders = buildColliders();
const grid = buildNavGrid(colliders);

describe('flat layout', () => {
  it('rests every food item on the floor or on a solid surface', () => {
    for (const food of foodSpots) {
      const supported =
        food.y <= 0.02 ||
        colliders.some(
          (c) => Math.abs(c.y1 - food.y) < 0.011 && food.x > c.x0 && food.x < c.x1 && food.z > c.z0 && food.z < c.z1,
        );
      expect(supported, `${food.id} floats`).toBe(true);
    }
  });

  it('leaves headroom above every food item', () => {
    for (const food of foodSpots) {
      const squashed = colliders.some(
        (c) =>
          c.y0 >= food.y + 0.01 &&
          c.y0 < food.y + PLAYER.height &&
          food.x > c.x0 &&
          food.x < c.x1 &&
          food.z > c.z0 &&
          food.z < c.z1,
      );
      expect(squashed, `${food.id} is wedged under something`).toBe(false);
    }
  });

  it('gives every part positive size', () => {
    for (const part of [...walls, ...furniture]) {
      const b = partBounds(part);
      expect(b.x1 - b.x0).toBeGreaterThan(0);
      expect(b.y1 - b.y0).toBeGreaterThan(0);
      expect(b.z1 - b.z0).toBeGreaterThan(0);
    }
  });

  it('has the player start and the flap entry point on open floor', () => {
    expect(isFree(grid, PLAYER.start.x, PLAYER.start.z)).toBe(true);
    expect(isFree(grid, FLAP.insideX, FLAP.z)).toBe(true);
  });
});

describe('navigation', () => {
  it('blocks furniture and walls but not the space under table tops', () => {
    expect(isFree(grid, -3, 2.6)).toBe(false);
    expect(isFree(grid, -3, 0.6)).toBe(true);
    expect(isFree(grid, -20, 0)).toBe(false);
  });

  it('connects every room through the doorways', () => {
    const living = { x: -3, z: -1 };
    for (const target of [
      { x: 4, z: -3.5 },
      { x: 4, z: 2 },
    ]) {
      const path = findPath(grid, living, target);
      expect(path).not.toBeNull();
      for (const node of path) expect(isFree(grid, node.x, node.z)).toBe(true);
    }
  });

  it('connects every mouse hole to the living room', () => {
    for (const hole of mouseHoles) {
      expect(findPath(grid, hole, { x: -3, z: -1 })).not.toBeNull();
    }
  });

  it('snaps blocked targets to the nearest free cell', () => {
    const index = nearestFreeCell(grid, -3, 2.6);
    const centre = cellCenter(grid, index);
    expect(grid.blocked[index]).toBe(0);
    expect(Math.hypot(centre.x + 3, centre.z - 2.6)).toBeLessThan(1);
  });

  it('never steps diagonally between blocked corners', () => {
    const path = findPath(grid, { x: -6, z: -3 }, { x: 6, z: 4 });
    for (let i = 1; i < path.length; i += 1) {
      const a = path[i - 1];
      const b = path[i];
      if (a.x !== b.x && a.z !== b.z) {
        expect(isFree(grid, a.x, b.z)).toBe(true);
        expect(isFree(grid, b.x, a.z)).toBe(true);
      }
    }
  });

  it('picks random points on open floor', () => {
    const rng = createRng(7);
    for (let i = 0; i < 50; i += 1) {
      const point = randomFreePoint(grid, rng);
      expect(isFree(grid, point.x, point.z)).toBe(true);
    }
  });

  it('walks an agent along a path to its end', () => {
    const agent = { x: -3, z: -1, heading: 0, path: null, pathIndex: 0 };
    expect(setPath(agent, grid, { x: 4, z: 2 })).toBe(true);
    let arrived = false;
    for (let i = 0; i < 2000 && !arrived; i += 1) arrived = followPath(agent, 3, 1 / 60);
    expect(arrived).toBe(true);
    expect(Math.hypot(agent.x - 4, agent.z - 2)).toBeLessThan(0.3);
    expect(followPath(agent, 3, 1 / 60)).toBe(true);
  });
});
