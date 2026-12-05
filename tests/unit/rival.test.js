import { describe, expect, it } from 'vitest';

import { FLAP, RIVAL } from '../../src/game/config.js';
import { buildColliders } from '../../src/game/layout/index.js';
import { buildNavGrid } from '../../src/game/nav.js';
import { befriend, canBeHit, createRival, damageRival, startFight, updateRival } from '../../src/game/rival.js';
import { createRng } from '../../src/game/rng.js';

const grid = buildNavGrid(buildColliders());
const DT = 1 / 60;

function makeWorld(player = { x: 5, y: 0, z: 3, invuln: 0 }) {
  return { grid, rng: createRng(11), player, mice: [], elapsed: 0 };
}

function run(rival, world, seconds, until) {
  const events = [];
  for (let i = 0; i < seconds / DT; i += 1) {
    world.elapsed += DT;
    events.push(...updateRival(rival, world, DT));
    if (until?.(events)) break;
  }
  return events;
}

const has = (events, type) => events.some((e) => e.type === type);

function rivalInRoom(world) {
  const rival = createRival(0);
  run(rival, world, 5, () => rival.state === 'waiting');
  return rival;
}

describe('rival cat', () => {
  it('stays outside until its delay has passed', () => {
    const rival = createRival(5);
    const world = makeWorld();
    expect(run(rival, world, 4)).toHaveLength(0);
    expect(rival.state).toBe('outside');
    expect(rival.x).toBe(FLAP.outsideX);
  });

  it('comes in through the cat flap and waits inside', () => {
    const rival = createRival(1);
    const world = makeWorld();
    const events = run(rival, world, 6, () => rival.state === 'waiting');
    expect(has(events, 'rivalEnter')).toBe(true);
    expect(rival.state).toBe('waiting');
    expect(rival.x).toBeCloseTo(FLAP.insideX, 5);
    expect(rival.z).toBe(FLAP.z);
  });

  it('asks for a decision when the player comes close', () => {
    const world = makeWorld();
    const rival = rivalInRoom(world);
    world.player = { x: rival.x + 1, y: 0, z: rival.z, invuln: 0 };
    const events = run(rival, world, 0.1);
    expect(has(events, 'rivalChoice')).toBe(true);
    expect(rival.state).toBe('choice');
  });

  it('walks up to a distant player and forces the decision', () => {
    const world = makeWorld({ x: 5, y: 0, z: 3, invuln: 0 });
    const rival = rivalInRoom(world);
    const events = run(rival, world, 30, (seen) => has(seen, 'rivalChoice'));
    expect(has(events, 'rivalChoice')).toBe(true);
    expect(world.elapsed).toBeLessThan(RIVAL.forceChoiceTime + 8);
  });

  describe('when the player is out of the flat', () => {
    const away = { x: -15, y: 3, z: -1.6, invuln: 0 };
    const atTheFlap = (rival) => Math.hypot(rival.x - FLAP.insideX, rival.z - FLAP.z);

    it('never forces the decision, however long the player stays away', () => {
      const world = { ...makeWorld(away), playerAway: true };
      const rival = rivalInRoom(world);
      const events = run(rival, world, RIVAL.forceChoiceTime * 4);
      expect(has(events, 'rivalChoice')).toBe(false);
      expect(rival.state).toBe('waiting');
      expect(atTheFlap(rival)).toBeLessThan(0.3);
    });

    it('does not ask through the wall, even with the player just outside the flap', () => {
      const world = { ...makeWorld({ x: FLAP.outsideX, y: 0, z: FLAP.z, invuln: 0 }), playerAway: true };
      const rival = rivalInRoom(world);
      expect(Math.hypot(rival.x - world.player.x, rival.z - world.player.z)).toBeLessThan(RIVAL.choiceRadius);
      expect(has(run(rival, world, 5), 'rivalChoice')).toBe(false);
    });

    it('goes back to the flap to wait if the player leaves while he is on his way over', () => {
      const world = makeWorld({ x: 5, y: 0, z: 3, invuln: 0 });
      const rival = rivalInRoom(world);
      run(rival, world, RIVAL.settleTime + 4);
      expect(atTheFlap(rival)).toBeGreaterThan(2);
      const waited = rival.timer;

      world.player = away;
      world.playerAway = true;
      const events = run(rival, world, 30);
      expect(has(events, 'rivalChoice')).toBe(false);
      expect(atTheFlap(rival)).toBeLessThan(0.3);
      // Time spent waiting for an absent player does not count towards forcing the question.
      expect(rival.timer).toBe(waited);
      expect(rival.moving).toBe(false);
    });

    it('picks the encounter up again when the player comes back in', () => {
      const world = { ...makeWorld(away), playerAway: true };
      const rival = rivalInRoom(world);
      run(rival, world, 40);
      world.player = { x: FLAP.insideX + 0.3, y: 0, z: FLAP.z, invuln: 0 };
      world.playerAway = false;
      expect(has(run(rival, world, 0.1), 'rivalChoice')).toBe(true);
      expect(rival.state).toBe('choice');
    });
  });

  it('does nothing while the choice is pending', () => {
    const world = makeWorld();
    const rival = rivalInRoom(world);
    rival.state = 'choice';
    const before = { x: rival.x, z: rival.z };
    expect(run(rival, world, 2)).toHaveLength(0);
    expect({ x: rival.x, z: rival.z }).toEqual(before);
  });

  describe('as a friend', () => {
    it('hunts the nearest mouse and reports the catch', () => {
      const world = makeWorld();
      const rival = rivalInRoom(world);
      befriend(rival);
      const mouse = { id: 9, x: -2, z: -2 };
      world.mice = [mouse];
      const events = run(rival, world, 12, (seen) => has(seen, 'friendCatch'));
      expect(events.find((e) => e.type === 'friendCatch').mouse).toBe(mouse);
      expect(rival.catchCooldown).toBe(RIVAL.friendCatchCooldown);
    });

    it('rests between catches instead of clearing the flat', () => {
      const world = makeWorld();
      const rival = rivalInRoom(world);
      befriend(rival);
      rival.catchCooldown = 0;
      world.mice = [{ id: 1, x: rival.x + 0.2, z: rival.z }];
      expect(has(run(rival, world, 0.2), 'friendCatch')).toBe(true);
      world.mice = [{ id: 2, x: rival.x + 0.2, z: rival.z }];
      expect(has(run(rival, world, RIVAL.friendCatchCooldown - 1), 'friendCatch')).toBe(false);
    });

    it('follows the player around when there is nothing to hunt', () => {
      const world = makeWorld({ x: 4, y: 0, z: 3, invuln: 0 });
      const rival = rivalInRoom(world);
      befriend(rival);
      run(rival, world, 15);
      expect(Math.hypot(rival.x - 4, rival.z - 3)).toBeLessThan(RIVAL.friendFollowDistance + 0.4);
      expect(rival.state).toBe('friend');
    });
  });

  describe('in a fight', () => {
    it('telegraphs with a hiss, lunges and hits a player who stands still', () => {
      const world = makeWorld({ x: -4, y: 0, z: 0.1, invuln: 0 });
      const rival = rivalInRoom(world);
      startFight(rival);
      const events = run(rival, world, 10, (seen) => has(seen, 'playerHit'));
      const order = events.map((e) => e.type);
      expect(order.indexOf('rivalHiss')).toBeGreaterThanOrEqual(0);
      expect(order.indexOf('rivalLunge')).toBeGreaterThan(order.indexOf('rivalHiss'));
      expect(order.indexOf('playerHit')).toBeGreaterThan(order.indexOf('rivalLunge'));
      expect(rival.phase).toBe('recover');
    });

    it('cannot hit a player who is up on furniture or invulnerable', () => {
      for (const player of [
        { x: -4, y: 1.2, z: 0.1, invuln: 0 },
        { x: -4, y: 0, z: 0.1, invuln: 99 },
      ]) {
        const world = makeWorld(player);
        const rival = rivalInRoom(world);
        startFight(rival);
        expect(has(run(rival, world, 8), 'playerHit')).toBe(false);
      }
    });

    it('staggers when hit and cannot be hit again until it recovers', () => {
      const world = makeWorld({ x: -4, y: 0, z: 0.1, invuln: 99 });
      const rival = rivalInRoom(world);
      startFight(rival);
      expect(canBeHit(rival)).toBe(true);
      expect(damageRival(rival, grid, world.rng)).toBe(false);
      expect(rival.hp).toBe(RIVAL.fightHp - 1);
      expect(canBeHit(rival)).toBe(false);
      run(rival, world, RIVAL.staggerTime + 0.1);
      expect(canBeHit(rival)).toBe(true);
    });

    it('flees back out through the cat flap after losing all its health', () => {
      const world = makeWorld({ x: -2, y: 0, z: -2, invuln: 99 });
      const rival = rivalInRoom(world);
      startFight(rival);
      rival.x = -2;
      rival.z = -1;
      damageRival(rival, grid, world.rng);
      damageRival(rival, grid, world.rng);
      expect(damageRival(rival, grid, world.rng)).toBe(true);
      expect(rival.state).toBe('fleeing');
      const events = run(rival, world, 10, (seen) => has(seen, 'rivalGone'));
      expect(has(events, 'rivalGone')).toBe(true);
      expect(rival.state).toBe('gone');
      expect(rival.x).toBeLessThanOrEqual(FLAP.outsideX);
      expect(run(rival, world, 1)).toHaveLength(0);
    });

    it('gives up and leaves when the fight times out', () => {
      const world = makeWorld({ x: 5, y: 1.5, z: 3, invuln: 0 });
      const rival = rivalInRoom(world);
      startFight(rival);
      const events = run(rival, world, RIVAL.fightTimeout + 1, (seen) => has(seen, 'fightTimeout'));
      expect(has(events, 'fightTimeout')).toBe(true);
      expect(rival.state).toBe('fleeing');
    });
  });
});
