import { describe, expect, it } from 'vitest';

import { PLAYER, WORLD } from '../../src/game/config.js';
import { buildColliders } from '../../src/game/layout/index.js';
import { createPlayer, stepPlayer } from '../../src/game/physics.js';

const colliders = buildColliders();
const DT = 1 / 60;
const idle = { wishX: 0, wishZ: 0, sprint: false, jump: false };

function playerAt(x, y, z) {
  return { ...createPlayer(), x, y, z };
}

function simulate(player, seconds, intentFor) {
  const events = [];
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i += 1) {
    const intent = typeof intentFor === 'function' ? intentFor(i, player) : intentFor;
    events.push(...stepPlayer(player, colliders, { ...idle, ...intent }, DT));
  }
  return events;
}

describe('player physics', () => {
  it('walks at walking speed and sprints faster', () => {
    const walker = playerAt(-3, 0, -3);
    simulate(walker, 1, { wishX: 1 });
    const sprinter = playerAt(-3, 0, -3);
    simulate(sprinter, 1, { wishX: 1, sprint: true });
    expect(walker.x - -3).toBeGreaterThan(PLAYER.walkSpeed * 0.8);
    expect(walker.x - -3).toBeLessThanOrEqual(PLAYER.walkSpeed);
    expect(sprinter.x).toBeGreaterThan(walker.x + 1);
  });

  it('is stopped by the outer wall', () => {
    const player = playerAt(-6, 0, -2);
    simulate(player, 3, { wishX: -1, sprint: true });
    expect(player.x).toBeCloseTo(WORLD.minX + PLAYER.halfWidth, 2);
  });

  it('cannot walk through the sofa', () => {
    const player = playerAt(-3, 0, 1.4);
    simulate(player, 2, { wishZ: 1 });
    expect(player.z).toBeLessThan(2.125 - PLAYER.halfWidth + 0.01);
    expect(player.y).toBe(0);
  });

  it('jumps to roughly cat height and lands again', () => {
    const player = playerAt(-1, 0, -1);
    let apex = 0;
    const events = simulate(player, 1.2, (frame, p) => {
      apex = Math.max(apex, p.y);
      return { jump: frame === 0 };
    });
    expect(apex).toBeGreaterThan(1.1);
    expect(apex).toBeLessThan(1.4);
    expect(player.y).toBe(0);
    expect(player.onGround).toBe(true);
    expect(events.map((e) => e.type)).toEqual(['jump', 'land']);
  });

  it('cannot jump again in mid-air', () => {
    const player = playerAt(-1, 0, -1);
    const events = simulate(player, 0.5, (frame) => ({ jump: frame === 0 || frame === 20 }));
    expect(events.filter((e) => e.type === 'jump')).toHaveLength(1);
  });

  it('jumps onto the sofa seat', () => {
    const player = playerAt(-3, 0, 1.8);
    simulate(player, 1.5, (frame) => ({ wishZ: frame < 20 ? 1 : 0, jump: frame === 2 }));
    expect(player.y).toBeGreaterThanOrEqual(0.42);
    expect(player.y).toBeLessThan(0.5);
    expect(player.onGround).toBe(true);
  });

  it('can leap clean over the sofa at full tilt', () => {
    const player = playerAt(-3, 0, 1.5);
    simulate(player, 1.5, (frame) => ({ wishZ: 1, jump: frame === 5 }));
    expect(player.z).toBeGreaterThan(3.2);
    expect(player.y).toBe(0);
  });

  it('jumps from the floor onto the kitchen counter', () => {
    const player = playerAt(5.8, 0, -3.9);
    simulate(player, 1.5, (frame) => ({ wishZ: -1, jump: frame === 2 }));
    expect(player.y).toBeCloseTo(0.9, 2);
  });

  it('climbs the cat tree to the top of the bookshelf', () => {
    const hop = (wish, frames = 14) => (frame) => ({ ...(frame < frames ? wish : {}), jump: frame === 2 });
    const player = playerAt(-4.6, 0, -3.8);
    simulate(player, 1.0, hop({ wishZ: -0.6 }));
    expect(player.y).toBeCloseTo(0.49, 2);
    simulate(player, 1.0, hop({ wishZ: -0.6 }));
    expect(player.y).toBeCloseTo(0.96, 2);
    simulate(player, 1.0, hop({ wishX: -0.6 }));
    expect(player.y).toBeCloseTo(1.45, 2);
    simulate(player, 1.0, hop({ wishX: -0.6 }, 26));
    expect(player.y).toBeCloseTo(1.8, 2);
  });

  it('steps up small ledges without jumping', () => {
    const player = playerAt(-3.47, 0.42, 2.25);
    simulate(player, 0.3, { wishZ: 1 });
    expect(player.y).toBeCloseTo(0.49, 2);
  });

  it('walks underneath the dining table', () => {
    const player = playerAt(4, 0, -0.4);
    simulate(player, 0.6, { wishZ: -1 });
    simulate(player, 0.6, { wishX: -0.3, wishZ: -1 });
    expect(player.z).toBeLessThan(-1.6);
    expect(player.y).toBe(0);
  });

  it('bumps its head when jumping under a table', () => {
    const player = playerAt(-3, 0, 0.6);
    let apex = 0;
    simulate(player, 0.6, (frame, p) => {
      apex = Math.max(apex, p.y);
      return { jump: frame === 0 };
    });
    expect(apex + PLAYER.height).toBeLessThanOrEqual(0.37 + 0.001);
  });

  it('falls off furniture edges', () => {
    const player = playerAt(-3, 0.42, 0.6);
    simulate(player, 1.5, { wishX: 1 });
    expect(player.y).toBe(0);
  });

  it('never rises through the ceiling', () => {
    const player = playerAt(-1, WORLD.ceiling - PLAYER.height - 0.05, -1);
    player.vy = 8;
    player.onGround = false;
    stepPlayer(player, colliders, idle, DT);
    expect(player.y + PLAYER.height).toBeLessThanOrEqual(WORLD.ceiling);
  });

  it('allows a short coyote-time jump just after leaving a ledge', () => {
    const player = playerAt(-3, 0.42, 0.6);
    let jumped = false;
    simulate(player, 1, (_, p) => {
      const shouldJump = !jumped && !p.onGround;
      if (shouldJump) jumped = true;
      return { wishX: 1, jump: shouldJump };
    });
    expect(jumped).toBe(true);
  });

  it('carries dash velocity and decays it', () => {
    const player = playerAt(-1, 0, 0);
    player.dashX = PLAYER.pounceSpeed;
    simulate(player, 1, idle);
    expect(player.x).toBeGreaterThan(-0.2);
    expect(Math.abs(player.dashX)).toBeLessThan(0.05);
  });
});
