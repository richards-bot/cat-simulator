import { describe, expect, it } from 'vitest';

import { NAP, PLAYER } from '../../src/game/config.js';
import { createGame, updateGame } from '../../src/game/game-state.js';
import { currentSpot, isNapping } from '../../src/game/naps.js';

const DT = 1 / 60;
const idle = { moveX: 0, moveZ: 0, yaw: Math.PI, pitch: 0, sprint: false, jump: false, action: false, nap: false };
const ofType = (events, type) => events.filter((e) => e.type === type);

function run(game, seconds, inputFor = idle) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    const input = typeof inputFor === 'function' ? inputFor(i) : inputFor;
    events.push(...updateGame(game, { ...idle, ...input }, DT));
  }
  return events;
}

const pressNap = (frame) => ({ nap: frame === 0 });

function newGame() {
  const game = createGame({ seed: 4, rivalDelay: 9999 });
  game.mice = [];
  return game;
}

function sitOn(game, id) {
  const spot = game.naps.spots.find((s) => s.id === id);
  Object.assign(game.player, { x: spot.x, y: spot.y, z: spot.z, vx: 0, vy: 0, vz: 0, onGround: true });
  return spot;
}

describe('finding nap spots', () => {
  it('scores a small bonus the first time the cat settles on a spot, and only then', () => {
    const game = newGame();
    const spot = sitOn(game, 'laundry');
    const first = run(game, 0.2);
    expect(ofType(first, 'spotFound')).toHaveLength(1);
    expect(ofType(first, 'spotFound')[0]).toMatchObject({ spot: { id: 'laundry' }, award: { points: NAP.findPoints } });
    expect(spot.found).toBe(true);
    expect(game.score.total).toBe(NAP.findPoints);

    // Walk away and come back: nothing more.
    Object.assign(game.player, { x: -3, y: 0, z: -1.6 });
    run(game, 0.2);
    sitOn(game, 'laundry');
    expect(ofType(run(game, 0.5), 'spotFound')).toHaveLength(0);
    expect(game.score.total).toBe(NAP.findPoints);
    expect(game.stats.spotsFound).toBe(1);
  });

  it('needs the cat to be on the spot, not under or beside it', () => {
    const game = newGame();
    const fridge = game.naps.spots.find((s) => s.id === 'fridge');
    Object.assign(game.player, { x: fridge.x, y: 0, z: fridge.z + 0.9 });
    run(game, 0.3);
    expect(fridge.found).toBe(false);
    expect(currentSpot(game)).toBeNull();
    sitOn(game, 'fridge');
    expect(currentSpot(game).id).toBe('fridge');
  });

  it('does not count a cat flying through a spot mid-jump', () => {
    const game = newGame();
    const spot = sitOn(game, 'box');
    game.player.onGround = false;
    game.player.vy = 3;
    updateGame(game, idle, DT);
    expect(spot.found).toBe(false);
  });
});

describe('napping', () => {
  it('takes a few seconds of lying still, then scores the spot once', () => {
    const game = newGame();
    const spot = sitOn(game, 'box');
    const started = run(game, 0.1, pressNap);
    expect(ofType(started, 'napStart')[0].spot.id).toBe('box');
    expect(isNapping(game)).toBe(true);
    expect(ofType(run(game, NAP.duration - 0.5), 'napDone')).toHaveLength(0);

    const [done] = ofType(run(game, 0.6), 'napDone');
    expect(done).toMatchObject({ spot: { id: 'box' }, repeat: false, award: { points: spot.points }, count: 1 });
    expect(spot.napped).toBe(true);
    expect(isNapping(game)).toBe(false);
    expect(game.stats.napsTaken).toBe(1);
    expect(game.score.total).toBe(NAP.findPoints + spot.points);
  });

  it('cannot be farmed: a second nap in the same spot scores nothing', () => {
    const game = newGame();
    const spot = sitOn(game, 'box');
    run(game, NAP.duration + 0.3, pressNap);
    const total = game.score.total;
    for (let i = 0; i < 3; i += 1) {
      const [again] = ofType(run(game, NAP.duration + 0.3, pressNap), 'napDone');
      expect(again).toMatchObject({ spot: { id: 'box' }, repeat: true, award: null });
    }
    expect(game.score.total).toBe(total);
    expect(game.stats.napsTaken).toBe(1);
    expect(spot.napped).toBe(true);
  });

  it('scores nothing for a nap in an ordinary place', () => {
    const game = newGame();
    const [done] = ofType(run(game, NAP.duration + 0.3, pressNap), 'napDone');
    expect(done).toMatchObject({ spot: null, award: null });
    expect(game.score.total).toBe(0);
  });

  it('holds the cat still, and costs clock time', () => {
    const game = newGame();
    sitOn(game, 'laundry');
    const before = { x: game.player.x, z: game.player.z, remaining: game.remaining };
    run(game, 1, pressNap);
    expect(game.player.x).toBe(before.x);
    expect(game.player.z).toBe(before.z);
    expect(game.remaining).toBeLessThan(before.remaining - 0.9);
  });

  it.each([
    ['walking off', { moveZ: 1 }],
    ['jumping', { jump: true }],
    ['pouncing', { action: true }],
  ])('is interrupted by %s, with no reward', (_, input) => {
    const game = newGame();
    const spot = sitOn(game, 'laundry');
    run(game, 1, pressNap);
    const events = run(game, 0.1, input);
    expect(ofType(events, 'napInterrupted')).toHaveLength(1);
    expect(isNapping(game)).toBe(false);
    expect(spot.napped).toBe(false);
    expect(ofType(run(game, NAP.duration), 'napDone')).toHaveLength(0);
    expect(game.score.total).toBe(NAP.findPoints);
  });

  it('cannot start in mid-air', () => {
    const game = newGame();
    game.player.y = 1;
    game.player.onGround = false;
    expect(ofType(run(game, 0.05, pressNap), 'napStart')).toHaveLength(0);
  });

  it('pays a bonus for napping in every spot, exactly once', () => {
    const game = newGame();
    const events = [];
    for (const spot of game.naps.spots) {
      sitOn(game, spot.id);
      events.push(...run(game, NAP.duration + 0.2, pressNap));
    }
    expect(ofType(events, 'napDone').filter((e) => e.award)).toHaveLength(game.naps.spots.length);
    expect(ofType(events, 'allNapped')).toHaveLength(1);
    const expected = game.naps.spots.reduce((sum, spot) => sum + spot.points + NAP.findPoints, 0) + NAP.allNappedBonus;
    // Teleporting between spots also "visits" the yard and upstairs, which is tested elsewhere.
    const exploring = ofType(events, 'zoneEnter').reduce((sum, e) => sum + (e.award?.points ?? 0), 0);
    expect(game.score.total).toBe(expected + exploring);

    sitOn(game, 'box');
    const total = game.score.total;
    const again = run(game, NAP.duration + 0.2, pressNap);
    expect(ofType(again, 'allNapped')).toHaveLength(0);
    expect(game.score.total).toBe(total);
  });
});

describe('napping only counts where the cat actually sleeps', () => {
  // The sunbeam is a patch of open floor, so nothing but the rules stops a cat sliding off it.
  const onSpot = (game, spot) => Math.hypot(game.player.x - spot.x, game.player.z - spot.z) <= spot.r + NAP.reachMargin;

  /** Sprints east across the sunbeam and lets go of the stick just before its far edge. */
  function sprintAcross(game, spot) {
    Object.assign(game.player, { x: spot.x - 1.3, y: spot.y, z: spot.z, vx: 0, vy: 0, vz: 0, onGround: true });
    for (let frame = 0; frame < 120 && game.player.x < spot.x + spot.r - 0.05; frame += 1) {
      updateGame(game, { ...idle, yaw: -Math.PI / 2, moveZ: 1, sprint: true }, DT);
    }
    expect(game.player.vx).toBeGreaterThan(PLAYER.sprintSpeed * 0.9);
    expect(onSpot(game, spot)).toBe(true);
  }

  it('a cat that runs onto a spot and curls up stops there instead of sliding off it', () => {
    const game = newGame();
    const spot = game.naps.spots.find((s) => s.id === 'sunbeam');
    sprintAcross(game, spot);

    const events = run(game, NAP.duration + 0.3, pressNap);
    expect(ofType(events, 'napStart')[0].spot.id).toBe('sunbeam');
    expect(ofType(events, 'napInterrupted')).toHaveLength(0);
    // Whatever is paid for was slept on: the cat is still inside the spot when the nap ends.
    expect(ofType(events, 'napDone')[0]).toMatchObject({ spot: { id: 'sunbeam' }, award: { points: spot.points } });
    expect(onSpot(game, spot)).toBe(true);
    expect(Math.hypot(game.player.vx, game.player.vz)).toBe(0);
  });

  it('carries no leftover pounce speed into a nap', () => {
    const game = newGame();
    const spot = sitOn(game, 'sunbeam');
    Object.assign(game.player, { x: spot.x + spot.r, dashX: 3 });
    const events = run(game, NAP.duration + 0.3, pressNap);
    expect(ofType(events, 'napDone')[0].award.points).toBe(spot.points);
    expect(game.player.x).toBeCloseTo(spot.x + spot.r, 5);
  });

  it('is cut short, unpaid, if the sleeping cat ends up off its spot', () => {
    const game = newGame();
    const spot = sitOn(game, 'sunbeam');
    run(game, 0.5, pressNap);
    expect(isNapping(game)).toBe(true);
    const beforeShove = game.score.total;
    // Something shoves the sleeper clear of the sunbeam without waking it any other way.
    game.player.dashX = 6;
    const events = run(game, NAP.duration + 0.3);
    expect(onSpot(game, spot)).toBe(false);
    expect(ofType(events, 'napInterrupted')).toHaveLength(1);
    expect(ofType(events, 'napDone')).toHaveLength(0);
    expect(spot.napped).toBe(false);
    expect(game.stats.napsTaken).toBe(0);
    expect(game.score.total).toBe(beforeShove);
  });

  it('does not pay for a spot the cat slid onto after dozing off beside it', () => {
    const game = newGame();
    const spot = game.naps.spots.find((s) => s.id === 'sunbeam');
    Object.assign(game.player, { x: spot.x - spot.r - 0.6, y: spot.y, z: spot.z, vx: 0, vy: 0, vz: 0, onGround: true });
    run(game, 0.3, pressNap);
    game.player.dashX = 6;
    const [done] = ofType(run(game, NAP.duration + 0.3), 'napDone');
    expect(done).toMatchObject({ spot: null, award: null });
    expect(spot.napped).toBe(false);
  });
});
