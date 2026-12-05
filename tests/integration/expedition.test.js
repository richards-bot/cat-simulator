import { describe, expect, it } from 'vitest';

import { EXPLORE, MOUSE, NAP, PLAYER, ROUND, SCORE, UPPER } from '../../src/game/config.js';
import { chooseRival, createGame, summarize, updateGame } from '../../src/game/game-state.js';
import { zoneAt } from '../../src/game/layout/index.js';
import { DT, yawTowards } from '../helpers/bot.js';

const U = UPPER.y;
const idle = { moveX: 0, moveZ: 0, yaw: Math.PI, pitch: 0, sprint: false, jump: false, action: false, nap: false };
const ofType = (events, type) => events.filter((e) => e.type === type);

/**
 * Plays the game the way a player would: turn to face the next waypoint and hold "forward".
 * No teleports. Returns the events seen, and fails if a waypoint is not reached in time.
 */
function walkRoute(game, route, { sprint = false } = {}) {
  const events = [];
  for (const point of route) {
    let arrived = false;
    for (let frame = 0; frame < 15 / DT && !arrived; frame += 1) {
      const { player } = game;
      arrived = Math.hypot(point.x - player.x, point.z - player.z) < 0.15;
      if (arrived) break;
      events.push(...updateGame(game, { ...idle, yaw: yawTowards(player, point), moveZ: 1, sprint }, DT));
    }
    const { x, y, z } = game.player;
    expect(arrived, `stuck at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)} on the way to ${point.x}, ${point.z}`).toBe(true);
    if (point.y !== undefined) expect(game.player.y, `height at ${point.x}, ${point.z}`).toBeCloseTo(point.y, 2);
  }
  return events;
}

// Waypoints, in the order a cat would meet them.
const OUT_OF_THE_FLAP = [
  { x: -6.2, z: 0, y: 0 },
  { x: -8.0, z: 0, y: 0 },
];
const UP_THE_OUTSIDE_STAIRS = [
  { x: -9.9, z: 4.7, y: 0 },
  { x: -10.9, z: 4.7, y: 0 },
  { x: -10.9, z: -1.6, y: U },
];
const IN_THROUGH_THE_UPSTAIRS_FLAP = [{ x: -12.6, z: -1.6, y: U }];
const HALL = (x) => ({ x, z: -1.6, y: U });
const TOUR_OF_THE_ROOMS = [
  { x: -12.8, z: -2.9, y: U },
  { x: -13.4, z: -5.2, y: U },
  { x: -12.8, z: -2.9, y: U },
  HALL(-13),
  { x: -13, z: 0.9, y: U },
  HALL(-13),
  HALL(-15.3),
  { x: -15.0, z: 0.5, y: U },
  HALL(-15.3),
  HALL(-18.7),
  { x: -18.3, z: 0.8, y: U },
  HALL(-18.7),
  { x: -20.6, z: -1.6, y: U },
  { x: -21.8, z: -0.4, y: U },
  { x: -20.6, z: -1.6, y: U },
  HALL(-18.7),
];
const DOWN_TO_THE_FRONT_DOOR_AND_BACK = [{ x: -18.72, z: -7.2, y: 0 }, HALL(-18.72)];
const HOME_AGAIN = [
  HALL(-12.6),
  { x: -10.9, z: -1.6, y: U },
  { x: -10.9, z: 4.7, y: 0 },
  // Round the foot of the stairs rather than over the corner of the bottom treads.
  { x: -9.9, z: 4.7, y: 0 },
  { x: -8.0, z: 0, y: 0 },
  { x: -6.0, z: 0, y: 0 },
  { x: PLAYER.start.x, z: PLAYER.start.z, y: 0 },
];

describe('an expedition upstairs and back, on foot', () => {
  it('walks from the living room, out of the cat flap, up the stairs and in through the upstairs flap', () => {
    const game = createGame({ seed: 5, rivalDelay: 9999 });
    const events = walkRoute(game, [...OUT_OF_THE_FLAP, ...UP_THE_OUTSIDE_STAIRS, ...IN_THROUGH_THE_UPSTAIRS_FLAP]);

    expect(ofType(events, 'flapPass').map((e) => `${e.flap}:${e.direction}`)).toEqual(['home:west', 'upper:west']);
    expect(ofType(events, 'zoneEnter').map((e) => e.zone)).toEqual(['yard', 'upper']);
    expect(ofType(events, 'zoneEnter').every((e) => e.first && e.award.points === EXPLORE.zonePoints)).toBe(true);
    expect(ofType(events, 'jump')).toHaveLength(0);
    expect(game.zone).toBe('upper');
    expect(game.player.y).toBeCloseTo(U, 5);
    expect(game.score.total).toBe(2 * EXPLORE.zonePoints);
    // The trip is short enough to make several times in a round.
    expect(game.elapsed).toBeLessThan(ROUND.duration / 12);
  });

  it('tours every upstairs room, the inside stairs and the front door, then returns home the same way', () => {
    const game = createGame({ seed: 5, rivalDelay: 9999 });
    game.mice = [];
    const out = walkRoute(game, [...OUT_OF_THE_FLAP, ...UP_THE_OUTSIDE_STAIRS, ...IN_THROUGH_THE_UPSTAIRS_FLAP]);
    const tour = walkRoute(game, [...TOUR_OF_THE_ROOMS, ...DOWN_TO_THE_FRONT_DOOR_AND_BACK]);
    expect(ofType(tour, 'zoneEnter')).toHaveLength(0);
    expect(game.zone).toBe('upper');

    const back = walkRoute(game, HOME_AGAIN);
    expect(ofType(back, 'flapPass').map((e) => `${e.flap}:${e.direction}`)).toEqual(['upper:east', 'home:east']);
    expect(ofType(back, 'zoneEnter').map((e) => [e.zone, e.first, e.award])).toEqual([
      ['yard', false, null],
      ['home', false, null],
    ]);
    expect(zoneAt(game.player.x)).toBe('home');
    expect(game.player.y).toBe(0);
    expect(game.player.onGround).toBe(true);
    // Exploring pays once per place, however often the cat goes back and forth. The only other
    // points on this route are for stumbling on the doormat at the bottom of the inside stairs.
    expect(ofType(tour, 'spotFound').map((e) => e.spot.id)).toEqual(['doormat']);
    expect(game.score.total).toBe(2 * EXPLORE.zonePoints + NAP.findPoints);
    expect(summarize(game)).toMatchObject({ zonesVisited: 3 });
    // Walked, never fell: stairs and thresholds do not throw the cat into the air.
    expect(ofType([...out, ...tour, ...back], 'land')).toHaveLength(0);
    expect(game.mode).toBe('playing');
  });

  it('can do the round trip twice over at a run without earning the exploring bonus again', () => {
    const game = createGame({ seed: 9, rivalDelay: 9999 });
    game.mice = [];
    const there = [...OUT_OF_THE_FLAP, ...UP_THE_OUTSIDE_STAIRS, ...IN_THROUGH_THE_UPSTAIRS_FLAP];
    for (let lap = 0; lap < 2; lap += 1) {
      walkRoute(game, there, { sprint: true });
      walkRoute(game, HOME_AGAIN, { sprint: true });
    }
    expect(game.score.total).toBe(2 * EXPLORE.zonePoints);
    expect(game.zone).toBe('home');
  });
});

describe('the rest of the game while the cat is away', () => {
  function run(game, seconds, input = idle) {
    const events = [];
    for (let i = 0; i < Math.round(seconds / DT); i += 1) events.push(...updateGame(game, { ...idle, ...input }, DT));
    return events;
  }
  const place = (game, x, y, z) => Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, onGround: true });

  it('keeps the original snacks, mice and Biscuit exactly where they were', () => {
    const game = createGame({ seed: 5 });
    expect(game.foods.slice(0, 10).map((f) => f.id)).toEqual([
      'kibble', 'milk', 'sausage', 'treats', 'cheese', 'salmon', 'fish', 'cream', 'chicken', 'tuna',
    ]);
    expect(game.foods.slice(0, 10).reduce((sum, f) => sum + f.points, 0)).toBe(250);
    expect(game.mice.filter((m) => m.level === 'home')).toHaveLength(MOUSE.count);
    expect(game.rival.state).toBe('outside');
    expect(game.rival.delay).toBe(ROUND.rivalDelay);
  });

  it('lets upstairs snacks be eaten and upstairs mice be caught', () => {
    const game = createGame({ seed: 5, rivalDelay: 9999 });
    place(game, -12.1, U + 0.9, 0.7);
    const eaten = ofType(run(game, 0.1, { action: true }), 'eat');
    expect(eaten[0].food.id).toBe('butter');

    const mouse = game.mice.find((m) => m.level === 'upper');
    expect(mouse.y).toBe(U);
    Object.assign(mouse, { x: -14.2, z: -1.6, state: 'wander', path: null, pause: 99 });
    place(game, -15, U, -1.6);
    game.player.pounceCooldown = 0;
    const events = [];
    for (let i = 0; i < 30; i += 1) events.push(...updateGame(game, { ...idle, yaw: -Math.PI / 2, action: i === 0 }, DT));
    const [caught] = ofType(events, 'catch');
    expect(caught.mouse).toBe(mouse);
    expect(caught.aerial).toBe(false);
  });

  it('keeps upstairs mice upstairs and home mice at home', () => {
    const game = createGame({ seed: 12, rivalDelay: 9999 });
    place(game, -9.5, 0, 0);
    for (let i = 0; i < 40 / DT; i += 1) {
      updateGame(game, idle, DT);
      if (i % 30) continue;
      for (const mouse of game.mice) {
        expect(zoneAt(mouse.x)).toBe(mouse.level);
        expect(mouse.y).toBe(mouse.level === 'upper' ? U : 0);
      }
    }
  });

  it('does not let a cat on the outside stairs spook the mice behind the wall', () => {
    const game = createGame({ seed: 5, rivalDelay: 9999 });
    const mouse = game.mice.find((m) => m.level === 'upper');
    Object.assign(mouse, { x: -12.2, z: 0.2, state: 'wander', path: null, pause: 99 });
    place(game, -10.9, 0.5, 0.8);
    game.player.onGround = false;
    expect(ofType(updateGame(game, idle, DT), 'mouseAlert')).toHaveLength(0);
  });

  it('still has Biscuit ask his question when the cat is upstairs, and both answers still work', () => {
    for (const choice of ['befriend', 'fight']) {
      const game = createGame({ seed: 5, rivalDelay: 1 });
      place(game, -15, U, -1.6);
      const events = run(game, 30);
      expect(ofType(events, 'rivalEnter')).toHaveLength(1);
      expect(game.mode).toBe('choice');
      expect(chooseRival(game, choice)).toHaveLength(1);
      expect(game.mode).toBe('playing');
      // Upstairs is out of his reach: he cannot land a hit through a wall and a storey.
      expect(ofType(run(game, 10), 'playerHit')).toHaveLength(0);
    }
  });

  it('sets a goal that needs more than the old flat alone, in a round long enough to explore', () => {
    const game = createGame({ seed: 5 });
    const homeSnacks = game.foods.slice(0, 10).reduce((sum, f) => sum + f.points, 0);
    expect(SCORE.target).toBeGreaterThan(homeSnacks);
    expect(ROUND.duration).toBeGreaterThanOrEqual(420);
    const everythingStatic =
      game.foods.reduce((sum, f) => sum + f.points, 0) + game.naps.spots.reduce((sum, s) => sum + s.points, 0);
    expect(everythingStatic).toBeGreaterThan(SCORE.target);
  });
});
