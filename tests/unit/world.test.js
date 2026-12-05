import { describe, expect, it } from 'vitest';

import { FLAP, PLAYER, UPPER } from '../../src/game/config.js';
import {
  INSIDE_STAIRS,
  OUTSIDE_STAIRS,
  UPPER_ROOMS,
  WORLD_MAP,
  YARD,
  buildColliders,
  dotTrail,
  flaps,
  foodSpots,
  furniture,
  melodySpots,
  mugSpots,
  napSpots,
  upperMouseHoles,
  yarnSpots,
  zoneAt,
} from '../../src/game/layout/index.js';
import { buildNavGrid, findPath, isFree } from '../../src/game/nav.js';
import { createPlayer, stepPlayer } from '../../src/game/physics.js';
import { createRng } from '../../src/game/rng.js';
import { DT, settle, walkTo } from '../helpers/bot.js';

const colliders = buildColliders();
const U = UPPER.y;
const upperFlap = flaps.find((flap) => flap.id === 'upper');
const at = (x, y, z) => ({ ...createPlayer(), x, y, z });

/** Height of whatever would hold the cat up at a point: the tallest collider top at or below `y`. */
function supportBelow(x, y, z) {
  let best = 0;
  for (const c of colliders) {
    if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && c.y1 <= y + 0.011) best = Math.max(best, c.y1);
  }
  return best;
}

function hasHeadroom(x, y, z) {
  return !colliders.some((c) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && c.y0 >= y + 0.011 && c.y0 < y + PLAYER.height);
}

describe('the cat flaps are real holes in real walls', () => {
  it('walks out of the home flat through the flap into the yard', () => {
    const cat = at(-6, 0, FLAP.z);
    expect(walkTo(cat, colliders, { x: -8.2, z: FLAP.z }).arrived).toBe(true);
    expect(zoneAt(cat.x)).toBe('yard');
    expect(cat.y).toBeCloseTo(0, 5);
  });

  it('walks back in from the yard the same way', () => {
    const cat = at(-8.2, 0, FLAP.z);
    expect(walkTo(cat, colliders, { x: -6, z: FLAP.z }).arrived).toBe(true);
    expect(zoneAt(cat.x)).toBe('home');
  });

  it('is blocked by the wall either side of the flap', () => {
    for (const z of [FLAP.z - 0.6, FLAP.z + 0.6, 2.5]) {
      const cat = at(-6, 0, z);
      expect(walkTo(cat, colliders, { x: -8.2, z }, { seconds: 3 }).arrived).toBe(false);
      expect(cat.x).toBeGreaterThan(-7 + PLAYER.halfWidth - 0.01);
    }
  });

  it('cannot be jumped through above the flap', () => {
    const cat = at(-6.6, 0, FLAP.z);
    const result = walkTo(cat, colliders, { x: -8.2, z: FLAP.z }, { seconds: 0.5, jump: true, sprint: true });
    expect(result.arrived).toBe(false);
    expect(cat.x).toBeGreaterThan(-7.01);
  });

  it('has a tunnel a cat fits through with a little room to spare', () => {
    for (const flap of flaps) {
      expect(flap.width).toBeGreaterThan(PLAYER.halfWidth * 2 + 0.15);
      expect(flap.y1 - flap.y0).toBeGreaterThan(PLAYER.height + 0.08);
      expect(flap.y0 - Math.floor(flap.y0)).toBeLessThanOrEqual(PLAYER.stepHeight);
    }
  });

  it('lets the cat into the upstairs flat from the landing, and out again', () => {
    const cat = at(-10.9, U, upperFlap.z);
    expect(walkTo(cat, colliders, { x: -12.6, z: upperFlap.z }).arrived).toBe(true);
    expect(zoneAt(cat.x)).toBe('upper');
    expect(cat.y).toBeCloseTo(U, 5);
    expect(walkTo(cat, colliders, { x: -10.9, z: upperFlap.z }).arrived).toBe(true);
    expect(zoneAt(cat.x)).toBe('yard');
    expect(cat.y).toBeCloseTo(U, 5);
  });
});

describe('stairs', () => {
  const s = OUTSIDE_STAIRS;
  const midX = (s.x0 + s.x1) / 2;

  it('climbs the outside staircase by walking alone', () => {
    const cat = at(midX, 0, s.footZ + 0.5);
    const climb = walkTo(cat, colliders, { x: midX, z: -1.6 }, { seconds: 12 });
    expect(climb.arrived).toBe(true);
    expect(cat.y).toBeCloseTo(s.topY, 5);
    expect(climb.events.filter((e) => e.type === 'jump')).toHaveLength(0);
    // Step-ups keep the paws down: the cat is never thrown into the air on the way up.
    expect(climb.grounded).toBeGreaterThan(0.98);
  });

  it('rises one tread at a time', () => {
    const cat = at(midX, 0, s.footZ + 0.3);
    const heights = new Set();
    for (let i = 0; i < 12 / DT && cat.z > -0.8; i += 1) {
      stepPlayer(cat, colliders, { wishX: 0, wishZ: -1, sprint: false, jump: false }, DT);
      if (cat.onGround) heights.add(Math.round(cat.y / s.rise));
    }
    expect(heights.size).toBeGreaterThanOrEqual(s.count);
  });

  it('walks back down without bouncing or a hard landing', () => {
    const cat = at(midX, s.topY, -1.6);
    const descent = walkTo(cat, colliders, { x: midX, z: s.footZ + 0.5 }, { seconds: 12 });
    expect(descent.arrived).toBe(true);
    expect(cat.y).toBe(0);
    expect(descent.events.filter((e) => e.type === 'land')).toHaveLength(0);
    expect(descent.grounded).toBeGreaterThan(0.98);
  });

  it('can be sprinted up and down too', () => {
    const cat = at(midX, 0, s.footZ + 0.5);
    expect(walkTo(cat, colliders, { x: midX, z: -1.6 }, { seconds: 8, sprint: true }).arrived).toBe(true);
    expect(cat.y).toBeCloseTo(s.topY, 5);
    expect(walkTo(cat, colliders, { x: midX, z: s.footZ + 0.5 }, { seconds: 8, sprint: true }).arrived).toBe(true);
    expect(cat.y).toBe(0);
  });

  it('lets the cat jump off the side and land in the yard', () => {
    const cat = at(midX, 0, s.footZ + 0.5);
    walkTo(cat, colliders, { x: midX, z: 1.6 }, { seconds: 6 });
    expect(cat.y).toBeGreaterThan(1.2);
    walkTo(cat, colliders, { x: -9, z: cat.z }, { seconds: 3, jump: true });
    expect(cat.y).toBe(0);
    expect(cat.x).toBeGreaterThan(s.x1);
  });

  it('goes down the inside stairs to the front door and back up to the hallway', () => {
    const i = INSIDE_STAIRS;
    const x = (i.x0 + i.x1) / 2;
    const cat = at(x, U, -1.6);
    const down = walkTo(cat, colliders, { x, z: -7.2 }, { seconds: 12 });
    expect(down.arrived).toBe(true);
    expect(cat.y).toBe(0);
    expect(down.events.filter((e) => e.type === 'land')).toHaveLength(0);
    const up = walkTo(cat, colliders, { x, z: -1.6 }, { seconds: 12 });
    expect(up.arrived).toBe(true);
    expect(cat.y).toBeCloseTo(U, 5);
  });

  it('keeps the front door shut: the stairwell is a dead end', () => {
    const cat = at(-18.72, 0, -7.2);
    for (const target of [
      { x: -18.72, z: -9 },
      { x: -16, z: -7.2 },
      { x: -21, z: -7.2 },
    ]) {
      walkTo(cat, colliders, target, { seconds: 2, sprint: true });
      expect(cat.x).toBeGreaterThan(INSIDE_STAIRS.x0);
      expect(cat.x).toBeLessThan(INSIDE_STAIRS.x1);
      expect(cat.z).toBeGreaterThan(-7.6);
    }
  });
});

describe('the upstairs flat is solid underfoot', () => {
  it('has a floor everywhere in every room', () => {
    for (const [name, room] of Object.entries(UPPER_ROOMS)) {
      if (name === 'stairwell') continue;
      for (let x = room.x0 + 0.2; x < room.x1 - 0.15; x += 0.45) {
        for (let z = room.z0 + 0.2; z < room.z1 - 0.15; z += 0.45) {
          expect(supportBelow(x, U, z), `${name} has a hole at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(U);
        }
      }
    }
  });

  it('has a ceiling the cat cannot jump through', () => {
    const cat = at(-15, U + UPPER.ceiling - PLAYER.height - 0.05, -1.6);
    cat.vy = 6;
    cat.onGround = false;
    settle(cat, colliders, 0.2);
    expect(cat.y + PLAYER.height).toBeLessThanOrEqual(U + UPPER.ceiling + 1e-9);
  });

  it('opens the stairwell to the hallway but nowhere else', () => {
    const cat = at(-18.7, U, -1.6);
    walkTo(cat, colliders, { x: -18.7, z: -3.2 }, { seconds: 2 });
    expect(cat.y).toBeLessThan(U);
    expect(cat.y).toBeGreaterThan(U - 1);
  });

  it('connects every room to the hallway through its doorway', () => {
    const routes = [
      [{ x: -12.8, z: -1.6 }, { x: -12.8, z: -4 }],
      [{ x: -13, z: -1.6 }, { x: -13, z: 1 }],
      [{ x: -15.3, z: -1.6 }, { x: -15.3, z: 0.4 }],
      [{ x: -18.7, z: -1.6 }, { x: -18.7, z: 0.4 }],
      [{ x: -18.7, z: -1.6 }, { x: -21, z: -1.6 }],
    ];
    for (const [from, to] of routes) {
      const cat = at(from.x, U, from.z);
      expect(walkTo(cat, colliders, to, { seconds: 4 }).arrived, `no way from ${from.x} to ${to.x}, ${to.z}`).toBe(true);
      expect(cat.y).toBeCloseTo(U, 5);
    }
  });

  it('keeps the walls between rooms solid', () => {
    const cat = at(-15.3, U, 1);
    walkTo(cat, colliders, { x: -13, z: 1 }, { seconds: 2, sprint: true });
    expect(cat.x).toBeLessThan(UPPER_ROOMS.bathroom.x1);
  });
});

describe('furniture upstairs can be climbed', () => {
  const hop = (cat, target, seconds = 2) => walkTo(cat, colliders, target, { seconds, jump: true, tolerance: 0.2 });

  it('jumps onto the L-shaped sofa', () => {
    const cat = at(-14.9, U, -3.8);
    hop(cat, { x: -14.9, z: -3.0 });
    expect(cat.onGround).toBe(true);
    expect(cat.y).toBeCloseTo(U + 0.49, 2);
  });

  it('jumps onto the galley worktop and from there onto the fridge', () => {
    const cat = at(-13.2, U, 1.0);
    hop(cat, { x: -13.9, z: 1.0 });
    expect(cat.y).toBeCloseTo(U + 0.9, 2);
    hop(cat, { x: -13.87, z: 2.25 });
    expect(cat.y).toBeCloseTo(U + 1.7, 2);
  });

  it('jumps into the bath', () => {
    const cat = at(-15.0, U, 1.75);
    hop(cat, { x: -15.87, z: 1.75 });
    expect(cat.y).toBeCloseTo(U + 0.12, 2);
  });

  it('climbs the storage steps onto the cabin bed, and can walk underneath it', () => {
    const cat = at(-19.8, U, 2.1);
    hop(cat, { x: -20.25, z: 2.1 });
    expect(cat.y).toBeCloseTo(U + 0.48, 2);
    hop(cat, { x: -20.75, z: 2.1 });
    expect(cat.y).toBeCloseTo(U + 0.96, 2);
    hop(cat, { x: -21.6, z: 2.1 });
    expect(cat.y).toBeCloseTo(U + 1.45, 2);

    const under = at(-22.0, U, 1.0);
    expect(walkTo(under, colliders, { x: -22.0, z: 2.1 }, { seconds: 3 }).arrived).toBe(true);
    expect(under.y).toBeCloseTo(U, 5);
  });

  it('jumps onto the computer table', () => {
    const cat = at(-17.3, U, 0.9);
    hop(cat, { x: -17.3, z: 0.2 });
    expect(cat.y).toBeCloseTo(U + 0.45, 2);
    hop(cat, { x: -17.3, z: -0.42 });
    expect(cat.y).toBeCloseTo(U + 0.74, 2);
  });

  it('jumps into the cardboard box at home and onto the bin in the yard', () => {
    const boxCat = at(-0.9, 0, 3.6);
    hop(boxCat, { x: -0.9, z: 4.4 });
    expect(boxCat.y).toBeCloseTo(0.03, 2);
    const binCat = at(-8.5, 0, 3.8);
    hop(binCat, { x: -8.5, z: 4.65 });
    expect(binCat.y).toBeCloseTo(0.5, 2);
    hop(binCat, { x: -7.75, z: 4.6 });
    expect(binCat.y).toBeCloseTo(1.05, 2);
  });
});

describe('the yard keeps the cat in', () => {
  it('cannot be escaped by running and jumping at random, from the ground or the stair top', () => {
    const rng = createRng(11);
    for (const start of [at(-9.5, 0, 0), at(-10.9, OUTSIDE_STAIRS.topY, -1.6), at(-10.9, 1.5, 1.6)]) {
      let wishX = 0;
      let wishZ = 0;
      for (let frame = 0; frame < 60 / DT; frame += 1) {
        if (frame % 40 === 0) {
          const angle = rng.range(0, Math.PI * 2);
          wishX = Math.cos(angle);
          wishZ = Math.sin(angle);
        }
        stepPlayer(start, colliders, { wishX, wishZ, sprint: true, jump: frame % 25 === 0 }, DT);
        if (zoneAt(start.x) !== 'yard') break;
        expect(start.z).toBeGreaterThan(YARD.z0);
        expect(start.z).toBeLessThan(YARD.z1);
        expect(start.y).toBeGreaterThanOrEqual(0);
        expect(start.y).toBeLessThan(6);
      }
    }
  });
});

describe('world data', () => {
  it('rests every snack on a surface with headroom, on every storey', () => {
    for (const food of foodSpots) {
      expect(Math.abs(supportBelow(food.x, food.y, food.z) - food.y), `${food.id} floats`).toBeLessThan(0.021);
      expect(hasHeadroom(food.x, food.y, food.z), `${food.id} is wedged`).toBe(true);
    }
  });

  it('gives every nap spot a surface to lie on, headroom, and a unique id', () => {
    expect(new Set(napSpots.map((spot) => spot.id)).size).toBe(napSpots.length);
    for (const spot of napSpots) {
      expect(supportBelow(spot.x, spot.y, spot.z), `${spot.id} has nothing under it`).toBeCloseTo(spot.y, 2);
      expect(hasHeadroom(spot.x, spot.y, spot.z), `${spot.id} has no headroom`).toBe(true);
      expect(zoneAt(spot.x)).toBe(spot.zone);
    }
  });

  it('spreads nap spots over the home flat, the yard and upstairs', () => {
    const zones = new Set(napSpots.map((spot) => spot.zone));
    expect([...zones].sort()).toEqual(['home', 'upper', 'yard']);
  });

  it('puts every puzzle piece somewhere a cat can get to', () => {
    for (const dot of dotTrail) expect(supportBelow(dot.x, dot.y, dot.z)).toBeCloseTo(dot.y, 2);
    for (const mug of mugSpots.mugs) expect(supportBelow(mug.x, mug.y, mug.z)).toBeCloseTo(mug.y, 2);
    for (const pad of melodySpots.pads) {
      const x = melodySpots.x + pad.dx;
      const z = melodySpots.z + pad.dz;
      expect(supportBelow(x, melodySpots.y, z)).toBeCloseTo(melodySpots.y, 2);
      expect(hasHeadroom(x, melodySpots.y - 0.02, z)).toBe(true);
    }
    const { bounds, home, basket } = yarnSpots;
    for (const point of [home, basket]) {
      expect(point.x).toBeGreaterThan(bounds.x0);
      expect(point.x).toBeLessThan(bounds.x1);
      expect(point.z).toBeGreaterThan(bounds.z0);
      expect(point.z).toBeLessThan(bounds.z1);
    }
  });
});

describe('navigation upstairs', () => {
  const grid = buildNavGrid(colliders, { minX: -24.25, maxX: -11.5, minZ: -7.75, maxZ: 2.75, y: U, needsFloor: true });

  it('treats the stairwell hole and the space outside the walls as blocked', () => {
    expect(isFree(grid, -18.7, -5)).toBe(false);
    expect(isFree(grid, -22, -6.5)).toBe(false);
    expect(isFree(grid, -15, -1.6)).toBe(true);
    expect(isFree(grid, -13, -5.5)).toBe(true);
  });

  it('joins every upstairs room, so mice can roam the whole flat', () => {
    const hall = { x: -15, z: -1.6 };
    for (const target of [
      { x: -13, z: -5.5 },
      { x: -13, z: 1 },
      { x: -15.2, z: 0.4 },
      { x: -18, z: 1.2 },
      { x: -21.5, z: -1 },
    ]) {
      const path = findPath(grid, hall, target);
      expect(path, `no path to ${target.x}, ${target.z}`).not.toBeNull();
      const end = path[path.length - 1];
      expect(Math.hypot(end.x - target.x, end.z - target.z)).toBeLessThan(0.4);
    }
  });

  it('has its mouse holes on open floor', () => {
    for (const hole of upperMouseHoles) {
      expect(isFree(grid, hole.x + hole.nx * 0.4, hole.z + hole.nz * 0.4)).toBe(true);
    }
  });
});

describe('the world map in the small bedroom', () => {
  const room = UPPER_ROOMS.bedroom2;
  const parts = furniture.filter((part) => part.tag === 'worldMap');
  const span = (lo, hi) => Math.max(...parts.map((p) => p[hi])) - Math.min(...parts.map((p) => p[lo]));
  const wall = { length: room.z1 - room.z0, height: UPPER.ceiling };

  it('hangs flat on the west wall, above the bed and below the ceiling', () => {
    expect(parts.length).toBeGreaterThan(20);
    for (const part of parts) {
      expect(part.solid).toBe(false);
      expect(part.x0).toBeGreaterThanOrEqual(room.x0);
      expect(part.x1).toBeLessThan(room.x0 + 0.05);
      expect(part.z0).toBeGreaterThanOrEqual(WORLD_MAP.z0 - 1e-9);
      expect(part.z1).toBeLessThanOrEqual(WORLD_MAP.z1 + 1e-9);
      expect(part.y0).toBeGreaterThan(U + 0.6);
      expect(part.y1).toBeLessThan(U + UPPER.ceiling);
    }
  });

  it('takes up most of that wall', () => {
    const width = span('z0', 'z1');
    const height = span('y0', 'y1');
    expect(width).toBeCloseTo(WORLD_MAP.z1 - WORLD_MAP.z0, 5);
    expect(width / wall.length).toBeGreaterThan(0.7);
    expect(height / wall.height).toBeGreaterThan(0.7);
    expect((width * height) / (wall.length * wall.height)).toBeGreaterThan(0.5);
    // More than twice the size of the poster it replaced (1.9 m by 1.0 m).
    expect(width * height).toBeGreaterThan(2 * 1.9 * 1.0);
  });

  it('shows land on every side of the equator, in more than one colour', () => {
    const land = parts.filter((p) => p.x1 > room.x0 + 0.025);
    const middle = U + (WORLD_MAP.y0 + WORLD_MAP.y1) / 2;
    expect(land.filter((p) => p.y0 > middle).length).toBeGreaterThan(5);
    expect(land.filter((p) => p.y1 < middle).length).toBeGreaterThan(5);
    expect(new Set(parts.map((p) => p.color)).size).toBeGreaterThanOrEqual(6);
  });
});
