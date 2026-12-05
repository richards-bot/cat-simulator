import { expect } from 'vitest';

import { PLAYER, UPPER } from '../../src/game/config.js';
import { updateGame } from '../../src/game/game-state.js';
import { DT, yawTowards } from './bot.js';

const U = UPPER.y;

export const IDLE = Object.freeze({ moveX: 0, moveZ: 0, yaw: Math.PI, pitch: 0, sprint: false, jump: false, action: false, nap: false });

const where = ({ x, y, z }) => `${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;

/**
 * Plays the game the way a player would: turn to face the next waypoint and hold "forward".
 * No teleports. Returns the events seen, and fails if a waypoint is not reached in time.
 * options: { sprint, tolerance, until } — `until(game)` ends the walk early (e.g. a pause for a choice).
 */
export function walkRoute(game, route, { sprint = false, tolerance = 0.15, until = () => false } = {}) {
  const events = [];
  for (const point of route) {
    let arrived = false;
    for (let frame = 0; frame < 15 / DT && !arrived; frame += 1) {
      if (until(game)) return events;
      const { player } = game;
      arrived = Math.hypot(point.x - player.x, point.z - player.z) < tolerance;
      if (arrived) break;
      events.push(...updateGame(game, { ...IDLE, yaw: yawTowards(player, point), moveZ: 1, sprint }, DT));
    }
    expect(arrived, `stuck at ${where(game.player)} on the way to ${point.x}, ${point.z}`).toBe(true);
    if (point.y !== undefined) expect(game.player.y, `height at ${point.x}, ${point.z}`).toBeCloseTo(point.y, 2);
  }
  return events;
}

/** Lets the game run with one held input (idle by default). */
export function wait(game, seconds, input = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) events.push(...updateGame(game, { ...IDLE, yaw: game.player.yaw, ...input }, DT));
  return events;
}

/** Presses the action button for one frame, looking along `yaw`, then lets the result play out. */
export function pressAction(game, yaw = game.player.yaw, seconds = 0.1) {
  return [...updateGame(game, { ...IDLE, yaw, action: true }, DT), ...wait(game, seconds, { yaw })];
}

/**
 * Jumps from where the cat stands onto something at `target`, holding forward in the air, and
 * waits to land. Fails unless the cat ends up standing at the target's height.
 */
export function jumpOnto(game, target) {
  const events = [];
  const yaw = yawTowards(game.player, target);
  for (let frame = 0; frame < 2 / DT; frame += 1) {
    const { player } = game;
    const short = Math.hypot(target.x - player.x, target.z - player.z) > 0.08;
    events.push(...updateGame(game, { ...IDLE, yaw, moveZ: short ? 1 : 0, jump: frame === 0 }, DT));
    if (frame > 5 && player.onGround) break;
  }
  expect(game.player.onGround, `still in the air at ${where(game.player)}`).toBe(true);
  expect(game.player.y, `jumped for ${target.x}, ${target.y}, ${target.z} but landed at ${where(game.player)}`).toBeCloseTo(target.y, 2);
  return events;
}

// Waypoints, in the order a cat would meet them.
export const HALL = (x) => ({ x, z: -1.6, y: U });
export const OUT_OF_THE_FLAP = [
  { x: -6.2, z: 0, y: 0 },
  { x: -8.0, z: 0, y: 0 },
];
export const UP_THE_OUTSIDE_STAIRS = [
  { x: -9.9, z: 4.7, y: 0 },
  { x: -10.9, z: 4.7, y: 0 },
  { x: -10.9, z: -1.6, y: U },
];
export const IN_THROUGH_THE_UPSTAIRS_FLAP = [{ x: -12.6, z: -1.6, y: U }];
export const TO_THE_UPSTAIRS_FLAT = [...OUT_OF_THE_FLAP, ...UP_THE_OUTSIDE_STAIRS, ...IN_THROUGH_THE_UPSTAIRS_FLAP];
export const HOME_AGAIN = [
  HALL(-12.6),
  { x: -10.9, z: -1.6, y: U },
  { x: -10.9, z: 4.7, y: 0 },
  // Round the foot of the stairs rather than over the corner of the bottom treads.
  { x: -9.9, z: 4.7, y: 0 },
  { x: -8.0, z: 0, y: 0 },
  { x: -6.0, z: 0, y: 0 },
  { x: PLAYER.start.x, z: PLAYER.start.z, y: 0 },
];
