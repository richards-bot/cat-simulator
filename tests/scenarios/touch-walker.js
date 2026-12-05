import { expect } from '@playwright/test';

import { LOOK_SENSITIVITY } from '../../src/input/touch.js';
import { createTrail, strideProgress, walkTo } from '../helpers/touch-route.js';
import { touchSession } from './helpers.js';

const REST_SPEED = 0.05;

/** The longest the stick has stayed pushed after a stride was over, in game seconds. */
const slowestLetGo = (page) => page.evaluate(() => window.__thumbs?.slowestLetGo ?? 0);

/**
 * Lets the page say when the game has taken in what the thumbs did. A touch event is
 * acknowledged before the page has acted on it, so "sent" is not "seen": the walker waits for the
 * look finger's lift to be handled and a frame to run, and for the joystick knob to be drawn back
 * at its centre, before it believes what it reads. This only watches; all input is real touch.
 */
async function watchThumbs(page) {
  // Evaluated as source so the page runs the very function the unit tests exercise.
  await page.evaluate(`window.__strideOver = ${strideProgress.toString()}`);
  await page.evaluate(() => {
    if (window.__thumbs) return;
    const thumbs = { lifts: 0, liftedAt: 0, stride: null, strideOverAt: null, slowestLetGo: 0 };
    window.__thumbs = thumbs;
    document.getElementById('game-canvas').addEventListener('pointerup', () => {
      thumbs.lifts += 1;
      thumbs.liftedAt = window.__catSim.game.elapsed;
    });
  });
}

/** The cat, once the stick is drawn back at rest and the cat has stopped. */
async function catAtRest(page) {
  const handle = await page.waitForFunction((restSpeed) => {
    const { game } = window.__catSim;
    const { x, y, z, yaw, vx, vz, dashX, dashZ, onGround } = game.player;
    if (document.getElementById('joystick-knob').style.transform !== 'translate(0px, 0px)') return false;
    const thumbs = window.__thumbs;
    // How long, in game time, the stick stayed pushed after a stride was over: the hands' lateness.
    if (thumbs.strideOverAt !== null) thumbs.slowestLetGo = Math.max(thumbs.slowestLetGo, game.elapsed - thumbs.strideOverAt);
    thumbs.strideOverAt = null;
    const speed = Math.hypot(vx + dashX, vz + dashZ);
    return onGround && speed < restSpeed ? { x, y, z, yaw, speed, elapsed: game.elapsed, late: thumbs.slowestLetGo } : false;
  }, REST_SPEED);
  return handle.jsonValue();
}

/**
 * Walks the cat along waypoints with two thumbs: the left on the joystick, the right dragging
 * across the screen to turn. How it steers is in tests/helpers/touch-route.js; this is only the
 * hands. A waypoint may carry `y` (the height the cat must be standing at once there) and
 * `radius` (how close it must stop, when the default is not close enough for what comes next).
 */
export async function walkRouteByTouch(page, route) {
  const send = await touchSession(page);
  await watchThumbs(page);
  const { width, height } = page.viewportSize();
  const rest = { id: 1, x: width * 0.22, y: height * 0.8 };
  const look = { id: 2, x: width * 0.66, y: height * 0.42 };
  let thumb = rest;
  const pushStick = async (pixels) => {
    if (rest.y - pixels === thumb.y) return;
    thumb = { ...rest, y: rest.y - pixels };
    await send('touchMove', [thumb]);
  };
  const hands = {
    async settle() {
      await pushStick(0);
      return catAtRest(page);
    },
    async turn(radians) {
      const lifts = await page.evaluate(() => window.__thumbs.lifts);
      const drag = -radians / LOOK_SENSITIVITY;
      const dragged = { ...look, x: look.x + drag };
      await send('touchStart', [thumb, look]);
      await send('touchMove', [thumb, { ...look, x: look.x + drag / 2 }]);
      await send('touchMove', [thumb, dragged]);
      // For touchEnd the protocol takes the points being lifted.
      await send('touchEnd', [dragged]);
      await page.waitForFunction((before) => window.__thumbs.lifts > before && window.__catSim.game.elapsed > window.__thumbs.liftedAt, lifts);
      return catAtRest(page);
    },
    async stride(plan, watch) {
      await page.evaluate((stride) => {
        window.__thumbs.stride = stride;
      }, watch);
      await pushStick(plan.push);
      await page.waitForFunction(() => {
        const { game } = window.__catSim;
        const thumbs = window.__thumbs;
        const over = window.__strideOver(thumbs.stride, { x: game.player.x, z: game.player.z, elapsed: game.elapsed });
        if (over) thumbs.strideOverAt ??= game.elapsed;
        return over;
      });
    },
  };

  await send('touchStart', [thumb]);
  const trail = createTrail();
  const lateness = async () => `Slowest let-go: ${(await slowestLetGo(page)).toFixed(2)} s of game time`;
  try {
    for (const point of route) {
      const cat = await walkTo(hands, point, trail).catch(async (error) => {
        throw new Error(`${error.message}. ${await lateness()}`, { cause: error });
      });
      if (point.y !== undefined) expect(cat.y, `height at ${point.x}, ${point.z}. Path: ${trail.text()}. ${await lateness()}`).toBeCloseTo(point.y, 1);
    }
  } finally {
    await send('touchEnd', []);
  }
}
