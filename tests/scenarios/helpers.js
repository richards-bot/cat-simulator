import { expect } from '@playwright/test';

/** Opens the game with optional tuning (?seed, ?time, ?rival) and fails the test on page errors. */
// Headless Chromium renders WebGL in software, so scenarios default to the lowest
// quality step to keep game time close to real time. One desktop test uses FULL_QUALITY.
export const LOW_QUALITY = 'seed=3&quality=low';
export const FULL_QUALITY = 'seed=3';

export async function openGame(page, query = LOW_QUALITY) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(`/?${query}`);
  await expect(page.locator('#screen-start')).toBeVisible();
  return errors;
}

export async function play(page, { touch = false } = {}) {
  const button = page.locator('#btn-play');
  if (touch) await button.tap();
  else await button.click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.waitForFunction(() => window.__catSim.state === 'playing');
}

/** Reads a snapshot of game state through the debug hook. */
export function snapshot(page) {
  return page.evaluate(() => {
    const { game, state, flapAngle } = window.__catSim;
    const { player, rival, score, stats } = game;
    return {
      state,
      flapAngle,
      mode: game.mode,
      remaining: game.remaining,
      boost: game.boost,
      score: score.total,
      stats: { ...stats },
      player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, onGround: player.onGround },
      rival: { state: rival.state, phase: rival.phase, hp: rival.hp, x: rival.x, z: rival.z },
      mice: game.mice.length,
    };
  });
}

export function teleport(page, x, y, z, yaw, pitch = 0) {
  return page.evaluate((args) => window.__catSim.teleport(...args), [x, y, z, yaw, pitch]);
}

/** Puts the player a short hop from the rival, facing it. */
export function faceRival(page, gap = 0.6) {
  return page.evaluate((distance) => {
    const { game, teleport: move } = window.__catSim;
    const { rival } = game;
    game.player.pounceCooldown = 0;
    game.player.invuln = 2;
    move(rival.x, 0, rival.z - distance, Math.PI);
  }, gap);
}

/**
 * Counts distinct colours in a freshly drawn frame. The game draws and reads the frame in one
 * task: reading the canvas from a later animation frame raced the compositor on slow machines
 * and saw a cleared buffer (one colour), which made this check flaky on hosted CI.
 */
export function countCanvasColours(page) {
  return page.evaluate(() => window.__catSim.sampleColours());
}

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function position(page) {
  return page.evaluate(() => {
    const { x, y, z, yaw, onGround } = window.__catSim.game.player;
    return { x, y, z, yaw, onGround };
  });
}

/** How far a point is from the cat, and how far the cat must turn (left positive) to face it. */
function bearingTo(player, point) {
  const dx = point.x - player.x;
  const dz = point.z - player.z;
  return { distance: Math.hypot(dx, dz), error: wrapAngle(Math.atan2(-dx, -dz) - player.yaw) };
}

/** Remembers where the cat has just been, so a failed walk can say how it went wrong. */
function createTrail(limit = 40, spacing = 0.25) {
  const points = [];
  return {
    add({ x, y, z }) {
      const last = points[points.length - 1];
      if (last && Math.hypot(x - last.x, y - last.y, z - last.z) < spacing) return;
      points.push({ x, y, z });
      if (points.length > limit) points.shift();
    },
    text: () => points.map(({ x, y, z }) => `(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`).join(' '),
  };
}

/**
 * A waypoint counts as reached inside its radius, or once the cat has brushed past it and is
 * moving away again: on a slow machine a whole step can fall between two looks at the game, and
 * doubling back for a point already passed is not what a player would do.
 */
const PASSING_DISTANCE = 0.6;
const reached = (distance, closest, radius) => distance < radius || (closest < PASSING_DISTANCE && distance > closest + 0.05);

const STEER = { arrive: 0.2, runBeyond: 1.2, aligned: 0.04, walkWithin: 0.3, mousePerRadian: 1 / 0.0023, legTimeout: 45_000 };

/**
 * A player's hands on keyboard and mouse: W (with Shift) to go, arrow keys for big turns, small
 * mouse movements for fine aim. Only real input events are sent.
 */
function createKeyboardWalker(page) {
  const { keyboard, mouse } = page;
  const held = new Set();
  const hold = async (key, wanted) => {
    if (held.has(key) === wanted) return;
    if (wanted) await keyboard.down(key);
    else await keyboard.up(key);
    if (wanted) held.add(key);
    else held.delete(key);
  };
  const { width, height } = page.viewportSize();
  let mouseX = width / 2;
  return {
    start: () => mouse.move(mouseX, height / 2),
    /** One steering decision towards a point. `go: false` only turns to face it. Returns the bearing. */
    async steer(player, point, { go = true } = {}) {
      const { distance, error } = bearingTo(player, point);
      const size = Math.abs(error);
      const nudge = -error * STEER.mousePerRadian;
      const mouseFits = mouseX + nudge > 100 && mouseX + nudge < width - 100;
      const fine = size <= STEER.walkWithin && mouseFits;
      await hold('ArrowLeft', !fine && size > STEER.aligned && error > 0);
      await hold('ArrowRight', !fine && size > STEER.aligned && error < 0);
      if (fine && size > STEER.aligned) {
        mouseX += nudge;
        await mouse.move(mouseX, height / 2);
      }
      // Run on the long stretches, walk the last metre so as not to overshoot.
      await hold('ShiftLeft', go && size <= STEER.walkWithin && distance > STEER.runBeyond);
      await hold('KeyW', go && size <= STEER.walkWithin);
      return { distance, error };
    },
    hold,
    async release() {
      for (const key of [...held]) await hold(key, false);
    },
  };
}

/**
 * Walks the cat along waypoints the way a player does. Every decision is made from the game
 * state, never from wall-clock time, so a slow machine just takes longer.
 * options.until: a function run in the page; the walk ends early once it returns true.
 */
export async function walkRouteByKeyboard(page, route, { until = null } = {}) {
  const walker = createKeyboardWalker(page);
  await walker.start();
  const trail = createTrail();

  for (const point of route) {
    const deadline = Date.now() + STEER.legTimeout;
    let closest = Infinity;
    for (;;) {
      if (until && (await page.evaluate(until))) {
        await walker.release();
        return;
      }
      const player = await position(page);
      trail.add(player);
      const { distance } = bearingTo(player, point);
      if (reached(distance, closest, STEER.arrive)) break;
      closest = Math.min(closest, distance);
      if (Date.now() > deadline) {
        await walker.release();
        throw new Error(`Stuck walking to ${point.x}, ${point.z}. Path: ${trail.text()}`);
      }
      await walker.steer(player, point);
    }
    if (point.y !== undefined) {
      await page.waitForFunction(() => window.__catSim.game.player.onGround);
      expect((await position(page)).y, `height at ${point.x}, ${point.z}. Path: ${trail.text()}`).toBeCloseTo(point.y, 1);
    }
  }
  await walker.release();
}

const atRest = (page) =>
  page.waitForFunction(() => {
    const { vx, vz, dashX, dashZ, onGround } = window.__catSim.game.player;
    return onGround && Math.hypot(vx + dashX, vz + dashZ) < 0.05;
  });

/** Turns on the spot, with arrow keys and mouse, until the cat faces a point. */
export async function turnToFace(page, point, walker = null) {
  const hands = walker ?? createKeyboardWalker(page);
  if (!walker) await hands.start();
  const deadline = Date.now() + STEER.legTimeout;
  for (;;) {
    const { error } = await hands.steer(await position(page), point, { go: false });
    if (Math.abs(error) <= STEER.aligned) break;
    if (Date.now() > deadline) throw new Error(`Could not turn to face ${point.x}, ${point.z}`);
  }
  await hands.release();
}

/**
 * Brings the cat to a stop within `radius` of a point, for places where a stride too far matters
 * (a worktop edge, a dance-mat pad). It does what a careful player does: face the spot, tap W to
 * cover about half the gap, let the cat stop, look again.
 */
export async function creepTo(page, point, radius = 0.1) {
  const walker = createKeyboardWalker(page);
  await walker.start();
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await atRest(page);
    const from = await position(page);
    const { distance } = bearingTo(from, point);
    if (distance < radius) return;
    await turnToFace(page, point, walker);
    await walker.hold('KeyW', true);
    await page.waitForFunction(
      ([x, z, stride]) => {
        const { player } = window.__catSim.game;
        return Math.hypot(player.x - x, player.z - z) >= stride;
      },
      [from.x, from.z, Math.max(0.02, distance * 0.5)],
    );
    await walker.hold('KeyW', false);
  }
  const { x, z } = await position(page);
  throw new Error(`Could not settle at ${point.x}, ${point.z}; ended at ${x.toFixed(2)}, ${z.toFixed(2)}`);
}

/**
 * Steers by keyboard towards a target that is worked out afresh in the page on every look (for
 * chasing something that moves), until `aim` returns null. `aim` runs in the page and returns {x, z}.
 */
export async function steerByKeyboard(page, aim, { timeout = STEER.legTimeout } = {}) {
  const walker = createKeyboardWalker(page);
  await walker.start();
  const deadline = Date.now() + timeout;
  for (;;) {
    const target = await page.evaluate(aim);
    if (!target) break;
    if (Date.now() > deadline) {
      await walker.release();
      throw new Error(`Still steering for ${target.x.toFixed(2)}, ${target.z.toFixed(2)} after ${timeout} ms`);
    }
    await walker.steer(await position(page), target);
  }
  await walker.release();
}

/** Raw multi-touch through the DevTools protocol; Playwright's touchscreen only taps. */
export async function touchSession(page) {
  const client = await page.context().newCDPSession(page);
  return (type, points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(({ id, x, y }) => ({ id, x, y, radiusX: 8, radiusY: 8, force: 1 })),
    });
}

const TOUCH_STEER = { arrive: 0.25, aligned: 0.05, walkWithin: 0.35, pixelsPerRadian: 1 / 0.0058, maxDrag: 100, push: 70, gentlePush: 36, runBeyond: 1.2 };

/**
 * Walks the cat along waypoints with two thumbs: the left pushes the joystick forward, the right
 * drags across the screen to steer. The joystick is let go for sharp turns, as a player would.
 */
export async function walkRouteByTouch(page, route) {
  const send = await touchSession(page);
  const { width, height } = page.viewportSize();
  const rest = { id: 1, x: width * 0.22, y: height * 0.8 };
  // Full push runs; a gentler push walks, for the last stretch before a waypoint.
  const pushed = { ...rest, y: rest.y - TOUCH_STEER.push };
  const eased = { ...rest, y: rest.y - TOUCH_STEER.gentlePush };
  const look = { id: 2, x: width * 0.66, y: height * 0.42 };
  let thumb = rest;
  await send('touchStart', [thumb]);
  const trail = createTrail();

  for (const point of route) {
    const deadline = Date.now() + STEER.legTimeout;
    let closest = Infinity;
    for (;;) {
      const player = await position(page);
      trail.add(player);
      const { distance, error } = bearingTo(player, point);
      // Narrow-route alignment points cannot be satisfied by brushing past.
      if (point.precise ? distance < TOUCH_STEER.arrive : reached(distance, closest, TOUCH_STEER.arrive)) break;
      closest = Math.min(closest, distance);
      if (Date.now() > deadline) {
        await send('touchEnd', []);
        throw new Error(`Stuck walking to ${point.x}, ${point.z}. Path: ${trail.text()}`);
      }
      const forward = distance > TOUCH_STEER.runBeyond ? pushed : eased;
      const wanted = Math.abs(error) <= TOUCH_STEER.walkWithin ? forward : rest;
      if (wanted !== thumb) {
        thumb = wanted;
        await send('touchMove', [thumb]);
      }
      if (Math.abs(error) > TOUCH_STEER.aligned) {
        const drag = Math.max(-TOUCH_STEER.maxDrag, Math.min(TOUCH_STEER.maxDrag, -error * TOUCH_STEER.pixelsPerRadian));
        const dragged = { ...look, x: look.x + drag };
        await send('touchStart', [thumb, look]);
        await send('touchMove', [thumb, { ...look, x: look.x + drag / 2 }]);
        await send('touchMove', [thumb, dragged]);
        // For touchEnd the protocol takes the points being lifted.
        await send('touchEnd', [dragged]);
        // Let the game take the turn in before measuring again.
        await page.waitForFunction((yaw) => window.__catSim.game.player.yaw !== yaw, player.yaw);
      }
    }
    if (point.y !== undefined) {
      // Brake before checking: the held joystick can carry the cat onto the next tread.
      thumb = rest;
      await send('touchMove', [thumb]);
      await atRest(page);
      await page.waitForFunction(() => window.__catSim.game.player.onGround);
      expect((await position(page)).y, `height at ${point.x}, ${point.z}. Path: ${trail.text()}`).toBeCloseTo(point.y, 1);
    }
  }
  await send('touchEnd', []);
}

/** Starts recording how far each cat flap swings, so a test can prove the cat pushed through it. */
export function watchFlaps(page) {
  return page.evaluate(() => {
    const peak = { home: 0, upper: 0 };
    window.__flapPeak = peak;
    const sample = () => {
      for (const id of Object.keys(peak)) peak[id] = Math.max(peak[id], Math.abs(window.__catSim.flapAngleOf(id)));
      requestAnimationFrame(sample);
    };
    sample();
  });
}

export const flapPeaks = (page) => page.evaluate(() => window.__flapPeak);

/** Zone, score and progress, read through the debug hook. */
export function progress(page) {
  return page.evaluate(() => {
    const { game } = window.__catSim;
    return { zone: game.zone, score: game.score.total, visited: { ...game.visited }, stats: { ...game.stats } };
  });
}

export async function waitForChoice(page) {
  await page.waitForFunction(() => window.__catSim.game.rival.state !== 'outside', null, { timeout: 15_000 });
  await page.waitForFunction(() => window.__catSim.state === 'choice', null, { timeout: 30_000 });
  await expect(page.locator('#screen-choice')).toBeVisible();
  // Choices are locked briefly so a stray key press cannot pick one.
  await expect(page.locator('#btn-befriend')).toBeEnabled();
}

/** Yaw that points the camera from one floor position at another. */
export const yawTowards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/** Lets the game run for a moment of game time, e.g. so the camera settles after a teleport. */
export async function letGameRun(page, seconds = 0.6) {
  const until = (await page.evaluate(() => window.__catSim.game.elapsed)) + seconds;
  await page.waitForFunction((t) => window.__catSim.game.elapsed >= t, until);
}

/** Gary, his gifts and what the cat is carrying, read through the debug hook. */
export function garyState(page) {
  return page.evaluate(() => {
    const { game, garyRoll } = window.__catSim;
    const { gary } = game;
    return {
      x: gary.x,
      y: gary.y,
      z: gary.z,
      state: gary.state,
      roll: gary.roll,
      drawnRoll: garyRoll,
      flops: gary.flops,
      given: gary.given,
      carrying: gary.carrying?.id ?? null,
      gifts: Object.fromEntries(gary.gifts.map((gift) => [gift.id, { state: gift.state, x: gift.x, y: gift.y, z: gift.z }])),
    };
  });
}

const PIXEL_KINDS = {
  ginger: (r, g, b) => r > 150 && r - g > 50 && g - b > 25,
  ocean: (r, g, b) => b - r > 60 && b - g > 25,
  land: (r, g, b) => g - r > 12 && g - b > 12,
};

/**
 * Looks at a freshly drawn frame: where the box spanned by the given world points lands on
 * screen (as fractions of the frame), and what share of the pixels inside it are of each kind.
 */
export function lookAtBox(page, corners) {
  return page.evaluate(
    ([points]) => {
      const frame = window.__catSim.inspect(points, 192, 108);
      const clamp = (value) => Math.max(0, Math.min(1, value));
      const us = frame.points.map((p) => p.u);
      const vs = frame.points.map((p) => p.v);
      const box = { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
      const x0 = Math.ceil(clamp(box.u0) * frame.width);
      const x1 = Math.floor(clamp(box.u1) * frame.width);
      const y0 = Math.ceil(clamp(box.v0) * frame.height);
      const y1 = Math.floor(clamp(box.v1) * frame.height);
      const inside = [];
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) inside.push(frame.pixels.slice((y * frame.width + x) * 4, (y * frame.width + x) * 4 + 3));
      }
      return { box, inFront: frame.points.every((p) => p.inFront), inside, width: frame.width, height: frame.height };
    },
    [corners],
  ).then(({ inside, ...view }) => ({
    ...view,
    pixels: inside.length,
    share: Object.fromEntries(
      Object.entries(PIXEL_KINDS).map(([kind, test]) => [kind, inside.filter(([r, g, b]) => test(r, g, b)).length / (inside.length || 1)]),
    ),
  }));
}
