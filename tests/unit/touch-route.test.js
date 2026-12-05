import { describe, expect, it } from 'vitest';

import { GARY, UPPER } from '../../src/game/config.js';
import { createGame, updateGame } from '../../src/game/game-state.js';
import { createRng } from '../../src/game/rng.js';
import { garyOption } from '../../src/game/gary.js';
import { DEAD_ZONE, LOOK_SENSITIVITY, STICK_RADIUS, readStick } from '../../src/input/touch.js';
import { TOUCH_ROUTE, bearingTo, planStride, speedOfPush, strideProgress, walkTo, watchStride } from '../helpers/touch-route.js';

const U = UPPER.y;
// The game never simulates more than this per step; main.js takes two such steps on a slow frame.
const STEP = 0.05;
const SLOW_FRAME = 0.1;
const REST_SPEED = 0.05;

/**
 * Thumbs on a machine that cannot keep up: every touch event lands `lag` frames after it was
 * decided, and word that a stride is over takes as long again to get back. The stick goes through
 * readStick() and the look finger moves in whole pixels, as on the real page.
 */
function slowHands(game, { lag: lagFor, frame = SLOW_FRAME }) {
  const lag = lagFor();
  const input = { moveX: 0, moveZ: 0, sprint: false, yaw: game.player.yaw, pitch: 0, jump: false, action: false, nap: false };
  const runFrame = (extra = {}) => {
    for (let left = frame; left > 1e-9; left -= STEP) updateGame(game, { ...input, ...extra }, Math.min(STEP, left));
  };
  const late = () => {
    for (let i = lag(); i > 0; i -= 1) runFrame();
  };
  const push = (pixels) => Object.assign(input, readStick(0, -Math.min(1, pixels / STICK_RADIUS)));
  let strideOverAt = null;
  let slowestLetGo = 0;
  const cat = () => {
    const { x, y, z, yaw, vx, vz, onGround } = game.player;
    return { x, y, z, yaw, onGround, speed: Math.hypot(vx, vz), elapsed: game.elapsed, late: slowestLetGo };
  };
  return {
    cat,
    press() {
      late();
      runFrame({ action: true });
    },
    async settle() {
      late();
      push(0);
      if (strideOverAt !== null) slowestLetGo = Math.max(slowestLetGo, game.elapsed - strideOverAt);
      strideOverAt = null;
      do runFrame();
      while (!(game.player.onGround && cat().speed < REST_SPEED));
      return cat();
    },
    async turn(radians) {
      late();
      input.yaw += Math.round(radians / LOOK_SENSITIVITY) * LOOK_SENSITIVITY;
      runFrame();
      return cat();
    },
    async stride(plan, watch) {
      late();
      push(plan.push);
      do runFrame();
      while (!strideProgress(watch, cat()));
      strideOverAt = game.elapsed;
      late();
    },
  };
}

async function walkRoute(hands, route) {
  for (const point of route) {
    const cat = await walkTo(hands, point);
    const { distance } = bearingTo(cat, point);
    expect(distance, `stopped at ${point.x}, ${point.z}`).toBeLessThan(point.radius ?? TOUCH_ROUTE.radius);
    expect(cat.speed, `still moving at ${point.x}, ${point.z}`).toBeLessThan(REST_SPEED);
    if (point.y !== undefined) expect(cat.y, `height at ${point.x}, ${point.z}`).toBeCloseTo(point.y, 2);
  }
}

// The same waypoints the phone scenarios walk (tests/scenarios/mobile.spec.js, gary.mobile.spec.js).
const OUT_AND_UP = [
  { x: -5.6, z: 0, y: 0 },
  { x: -6.3, z: 0, y: 0 },
  { x: -8.0, z: 0, y: 0 },
  { x: -9.9, z: 4.7, y: 0 },
  { x: -10.9, z: 5.0, y: 0 },
  { x: -10.9, z: -1.6, y: U },
  { x: -12.6, z: -1.6, y: U },
  { x: -10.9, z: -1.6, y: U },
];
const BESIDE_GARY = { x: -18.35, z: -0.15, y: U, radius: 0.1 };
const DUCK_TO_GARY = [{ x: -15.3, z: -1.6, y: U }, { x: -18.7, z: -1.6, y: U }, { x: -18.7, z: -0.5, y: U }, BESIDE_GARY];

// Frames between deciding on a touch and the game seeing it, and the same again for word of a
// finished stride to get back: four slow frames each way is 0.8 s of game time between the cat
// reaching a spot and the stick being let go. Hosted CI has been measured at about half that.
// Each makes a fresh lag for one walk, so the uneven one is the same every run.
const always = (frames) => () => () => frames;
const uneven = (most, seed) => () => {
  const random = createRng(seed);
  return () => random.int(most + 1);
};
const LAGS = [
  { name: 'prompt hands at 60 fps', lag: always(0), frame: 1 / 60 },
  { name: 'prompt hands on slow frames', lag: always(0) },
  { name: 'hands one slow frame late', lag: always(1) },
  { name: 'hands two slow frames late', lag: always(2) },
  { name: 'hands four slow frames late', lag: always(4) },
  { name: 'hands anything up to three slow frames late', lag: uneven(3, 7) },
];

describe('touch route walker with late hands', () => {
  it.each(LAGS)('climbs the outside stairs, goes in through the flap and comes back out: $name', async (options) => {
    const game = createGame({ seed: 3, rivalDelay: 9999 });
    await walkRoute(slowHands(game, options), OUT_AND_UP);
    expect(game.zone).toBe('yard');
    expect(game.visited).toEqual({ home: true, yard: true, upper: true });
    expect(game.player.y).toBeCloseTo(U, 2);
  });

  it.each(LAGS)('carries the duck to Gary and stops where it can be given: $name', async (options) => {
    const game = createGame({ seed: 3, rivalDelay: 9999 });
    Object.assign(game.player, { x: -15.3, y: U, z: 0.5 });
    const hands = slowHands(game, options);
    hands.press();
    expect(game.gary.carrying?.id).toBe('duck');

    await walkRoute(hands, DUCK_TO_GARY);
    expect(game.gary.carrying?.id).toBe('duck');
    expect(garyOption(game)?.kind).toBe('give');
  });

  it('asks for a spot beside Gary that is inside his reach wherever in it the cat stops', () => {
    const { gary } = createGame({ seed: 3 });
    const fromGary = Math.hypot(BESIDE_GARY.x - gary.x, BESIDE_GARY.z - gary.z);
    expect(fromGary + BESIDE_GARY.radius).toBeLessThan(GARY.reach);
    // The default radius would not do: this is what let the phone scenario stop out of reach.
    expect(fromGary + TOUCH_ROUTE.radius).toBeGreaterThan(GARY.reach);
  });
});

describe('planStride', () => {
  it('runs only when far away, and lets go well short of the point', () => {
    const plan = planStride(6.6);
    expect(readStick(0, -Math.min(1, plan.push / STICK_RADIUS)).sprint).toBe(true);
    expect(plan.stopWithin).toBe(TOUCH_ROUTE.runStopShort);
  });

  it('never runs inside the last few metres and always pushes past the dead zone', () => {
    for (let distance = 0.02; distance <= TOUCH_ROUTE.runBeyond; distance += 0.02) {
      const { push } = planStride(distance);
      const stick = readStick(0, -push / STICK_RADIUS);
      expect(stick.sprint, `at ${distance}`).toBe(false);
      expect(stick.moveZ, `at ${distance}`).toBeGreaterThan(DEAD_ZONE);
    }
  });

  it('slows down as the point gets nearer', () => {
    const pushes = [3, 2, 1, 0.5, 0.25, 0.1].map((distance) => planStride(distance).push);
    expect(pushes).toEqual([...pushes].sort((a, b) => b - a));
    expect(pushes[0]).toBeGreaterThan(pushes[pushes.length - 1]);
  });

  it('leaves 0.4 s of game time to let go in before the cat can pass or leave the point, whatever it has learned so far', () => {
    const late = 0.4;
    for (const learned of [0, 0.2, 0.4]) {
      for (const radius of [0.1, TOUCH_ROUTE.radius]) {
        for (let distance = radius; distance <= 8; distance += 0.05) {
          const { push, stopWithin } = planStride(distance, radius, learned);
          const stopsAt = stopWithin - speedOfPush(push) * late;
          expect(stopsAt, `from ${distance.toFixed(2)} for radius ${radius}, having learned ${learned}`).toBeGreaterThan(-radius);
        }
      }
    }
  });

  it('lets go early by as far as the cat travels while the hands are late', () => {
    const late = 0.4;
    const prompt = planStride(2, TOUCH_ROUTE.radius, 0);
    const learned = planStride(2, TOUCH_ROUTE.radius, late);
    expect(learned.push).toBe(prompt.push);
    expect(learned.stopWithin - prompt.stopWithin).toBeCloseTo(speedOfPush(prompt.push) * late, 6);
    // Hands late enough to carry the cat past the near edge aim the last stride at the middle of the circle.
    const last = planStride(0.39, TOUCH_ROUTE.radius, 0.6);
    expect(last.stopWithin).toBeGreaterThan(TOUCH_ROUTE.radius * TOUCH_ROUTE.letGoInside);
    expect(last.stopWithin - speedOfPush(last.push) * 0.6).toBeCloseTo(0, 6);
  });

  it('always asks for some ground to be covered, however late the hands are', () => {
    for (const distance of [0.11, 0.3, 1, 2.9, 3.1, 6]) {
      const { stopWithin } = planStride(distance, 0.1, 5);
      expect(stopWithin, `from ${distance}`).toBeLessThan(distance);
    }
  });
});

describe('strideProgress', () => {
  const start = { x: 0, z: 0, yaw: 0, elapsed: 10 };
  const point = { x: 0, z: -2 };

  it('carries on while the cat closes in, and ends near the point', () => {
    const watch = watchStride(start, point, 1);
    expect(strideProgress(watch, { x: 0, z: -0.5, elapsed: 10.2 })).toBeNull();
    expect(strideProgress(watch, { x: 0, z: -1.0, elapsed: 10.4 })).toBe('near');
  });

  it('ends when the cat is going away from the point', () => {
    const watch = watchStride(start, point, 0.1);
    expect(strideProgress(watch, { x: 0.5, z: -1.9, elapsed: 10.5 })).toBeNull();
    expect(strideProgress(watch, { x: 0.5, z: -2.4, elapsed: 10.7 })).toBe('passed');
  });

  it('ends when the cat makes no headway for a while of game time, however long that takes on the clock', () => {
    const watch = watchStride(start, point, 1);
    expect(strideProgress(watch, { x: 0, z: -0.3, elapsed: 10.1 })).toBeNull();
    expect(strideProgress(watch, { x: 0, z: -0.3, elapsed: 10.1 + TOUCH_ROUTE.stallAfter - 0.01 })).toBeNull();
    expect(strideProgress(watch, { x: 0, z: -0.3, elapsed: 10.1 + TOUCH_ROUTE.stallAfter + 0.01 })).toBe('stalled');
  });
});

describe('readStick', () => {
  it('ignores a thumb resting inside the dead zone', () => {
    expect(readStick(0, -(DEAD_ZONE - 0.01))).toEqual({ moveX: 0, moveZ: 0, sprint: false });
  });

  it('walks faster the further the stick is pushed, and runs only near the rim', () => {
    expect(readStick(0, -0.5)).toEqual({ moveX: 0, moveZ: 0.5, sprint: false });
    expect(readStick(0.3, -0.4)).toEqual({ moveX: 0.3, moveZ: 0.4, sprint: false });
    expect(readStick(0, -1).sprint).toBe(true);
  });
});
