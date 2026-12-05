import { expect, test } from '@playwright/test';

import {
  LOW_QUALITY,
  countCanvasColours,
  flapPeaks,
  openGame,
  play,
  progress,
  snapshot,
  teleport,
  touchSession,
  waitForChoice,
  watchFlaps,
} from './helpers.js';
import { walkRouteByTouch } from './touch-walker.js';

const MIN_TOUCH_TARGET = 44;

async function expectInsideViewport(page, selector) {
  await expect(page.locator(selector)).toBeVisible();
  const box = await page.locator(selector).boundingBox();
  const viewport = page.viewportSize();
  expect(box, selector).not.toBeNull();
  expect(box.x, selector).toBeGreaterThanOrEqual(0);
  expect(box.y, selector).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, selector).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height, selector).toBeLessThanOrEqual(viewport.height);
  return box;
}

test.describe('mobile: touch controls', () => {
  test('shows touch help and large on-screen controls that fit the screen', async ({ page }) => {
    const errors = await openGame(page);
    await expect(page.locator('#help-touch')).toBeVisible();
    await expect(page.locator('#help-desktop')).toBeHidden();
    await expectInsideViewport(page, '#btn-play');

    await play(page, { touch: true });
    await expect(page.locator('#touch-controls')).toBeVisible();
    for (const selector of ['#btn-jump', '#btn-action', '#btn-nap', '#btn-pause', '#btn-mute', '#joystick-base']) {
      const box = await expectInsideViewport(page, selector);
      expect(box.width, selector).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      expect(box.height, selector).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    }
    await expect(page.locator('#btn-jump')).toHaveAccessibleName('Jump');
    await expect(page.locator('#btn-action')).toHaveAccessibleName('Pounce');
    await expect(page.locator('#btn-nap')).toHaveAccessibleName('Nap');
    for (const selector of ['.score-panel', '#timer-panel', '#scent', '#quest', '.hud-chips']) await expectInsideViewport(page, selector);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await countCanvasColours(page)).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });

  test('HUD panels do not overlap each other', async ({ page }) => {
    await openGame(page);
    await play(page, { touch: true });
    await expect(page.locator('#scent')).toBeVisible();
    const boxes = await Promise.all(
      ['.score-panel', '#timer-panel', '.hud-buttons', '.hud-chips', '#scent', '#quest', '#btn-nap', '#btn-jump', '#btn-action', '#joystick-base'].map(
        (s) => page.locator(s).boundingBox(),
      ),
    );
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart, `HUD boxes ${i} and ${j} overlap`).toBe(true);
      }
    }
  });

  test('moves with the joystick and looks with a second finger at the same time', async ({ page }) => {
    await openGame(page);
    await play(page, { touch: true });
    const send = await touchSession(page);
    const { width, height } = page.viewportSize();
    const stick = { id: 1, x: width * 0.22, y: height * 0.8 };
    const look = { id: 2, x: width * 0.7, y: height * 0.45 };
    const before = await snapshot(page);

    await send('touchStart', [stick]);
    await send('touchMove', [{ ...stick, y: stick.y - 70 }]);
    await page.waitForFunction((z) => window.__catSim.game.player.z > z + 0.3, before.player.z);

    // Second finger goes down while the first is still steering.
    const pushed = { ...stick, y: stick.y - 70 };
    await send('touchStart', [pushed, look]);
    const midway = await snapshot(page);
    let lookNow = look;
    for (let step = 1; step <= 6; step += 1) {
      lookNow = { ...look, x: look.x - step * 14, y: look.y + step * 4 };
      await send('touchMove', [pushed, lookNow]);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(250);
    const after = await snapshot(page);

    expect(after.player.yaw).toBeGreaterThan(midway.player.yaw + 0.2);
    expect(after.player.pitch).toBeLessThan(midway.player.pitch);
    const travelled = Math.hypot(after.player.x - midway.player.x, after.player.z - midway.player.z);
    expect(travelled).toBeGreaterThan(0.3);

    // Lifting the look finger must not interrupt walking.
    // (For touchEnd the protocol takes the points being lifted; an empty list lifts the rest.)
    await send('touchEnd', [lookNow]);
    // Back to open floor first, so a wall cannot be what stops the cat.
    await teleport(page, -3, 0, -2.5, after.player.yaw);
    await page.waitForFunction(
      () => Math.hypot(window.__catSim.game.player.x + 3, window.__catSim.game.player.z + 2.5) > 0.4,
    );
    await send('touchEnd', []);
    await page.waitForTimeout(400);
    const stopped = await snapshot(page);
    await page.waitForTimeout(300);
    const settled = await snapshot(page);
    expect(Math.hypot(settled.player.x - stopped.player.x, settled.player.z - stopped.player.z)).toBeLessThan(0.05);
  });

  test('jump and action buttons work, and the action button turns into Eat near food', async ({ page }) => {
    await openGame(page);
    await play(page, { touch: true });
    await page.locator('#btn-jump').tap();
    await page.waitForFunction(() => window.__catSim.game.player.y > 0.5);
    await page.waitForFunction(() => window.__catSim.game.player.onGround);

    await page.evaluate(() => {
      window.__catSim.game.mice.length = 0;
    });
    const before = await snapshot(page);
    await page.locator('#btn-action').tap();
    await page.waitForFunction((z) => window.__catSim.game.player.z > z + 0.5, before.player.z);

    await teleport(page, 1.7, 0, -0.15, 0, -0.5);
    await expect(page.locator('#btn-action')).toHaveAccessibleName('Eat');
    await expect(page.locator('#prompt')).toContainText('Tap');
    await page.locator('#btn-action').tap();
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#btn-action')).toHaveAccessibleName('Pounce');
  });

  test('the befriend / fight choice is usable by touch', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&rival=1`);
    await play(page, { touch: true });
    await teleport(page, -4.6, 0, 0, Math.PI / 2);
    await waitForChoice(page);
    for (const selector of ['#btn-befriend', '#btn-fight']) {
      const box = await expectInsideViewport(page, selector);
      expect(box.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    }
    await page.locator('#btn-befriend').tap();
    await expect(page.locator('#screen-choice')).toBeHidden();
    await expect(page.locator('#friend')).toBeVisible();
    await expect(page.locator('#touch-controls')).toBeVisible();
    expect((await snapshot(page)).rival.state).toBe('friend');
  });

  test('pause, game over and replay work by touch', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&time=6`);
    await play(page, { touch: true });
    await page.locator('#btn-pause').tap();
    await expect(page.locator('#screen-pause')).toBeVisible();
    await page.locator('#btn-resume').tap();
    await expect(page.locator('#screen-over')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#touch-controls')).toBeHidden();
    await expectInsideViewport(page, '#btn-again');
    await page.locator('#btn-again').tap();
    await expect(page.locator('#screen-over')).toBeHidden();
    expect((await snapshot(page)).state).toBe('playing');
  });
});

test.describe('mobile: the wider world by touch', () => {
  test('walks out of the cat flap, up the outside stairs, into the upstairs flat and back out, by thumbs alone', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page);
    await play(page, { touch: true });
    await watchFlaps(page);
    // Toasts can expire before the touch route reaches its next waypoint.
    await page.evaluate(() => {
      window.__routeToasts = [];
      new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node instanceof HTMLElement && node.matches('.toast')) window.__routeToasts.push(node.textContent);
          }
        }
      }).observe(document.querySelector('#toasts'), { childList: true });
    });

    await walkRouteByTouch(page, [
      { x: -5.6, z: 0, y: 0 },
      { x: -6.3, z: 0, y: 0 },
      { x: -8.0, z: 0, y: 0 },
    ]);
    expect((await progress(page)).zone).toBe('yard');
    expect(await page.evaluate(() => window.__routeToasts)).toEqual(expect.arrayContaining([expect.stringContaining('back yard')]));

    await walkRouteByTouch(page, [
      { x: -9.9, z: 4.7, y: 0 },
      // Line up with the stairs on the flat, clear of the first tread at z=4.16.
      { x: -10.9, z: 5.0, y: 0 },
      { x: -10.9, z: -1.6, y: 3 },
      { x: -12.6, z: -1.6, y: 3 },
    ]);
    const upstairs = await progress(page);
    expect(upstairs.zone).toBe('upper');
    expect(upstairs.visited).toEqual({ home: true, yard: true, upper: true });
    expect(upstairs.score).toBeGreaterThanOrEqual(30);
    expect(await page.evaluate(() => window.__routeToasts)).toEqual(expect.arrayContaining([expect.stringContaining('upstairs flat')]));

    // And out again: the flap works in both directions.
    await walkRouteByTouch(page, [{ x: -10.9, z: -1.6, y: 3 }]);
    expect((await progress(page)).zone).toBe('yard');
    const peaks = await flapPeaks(page);
    expect(peaks.home).toBeGreaterThan(0.3);
    expect(peaks.upper).toBeGreaterThan(0.3);
    expect(errors).toEqual([]);
  });

  test('the nap button glows at a nap spot, scores once and will not pay twice', async ({ page }) => {
    await openGame(page);
    await play(page, { touch: true });
    const nap = page.locator('#btn-nap');
    await expect(nap).not.toHaveClass(/is-ready/);

    await teleport(page, -0.9, 0.3, 4.4, 0);
    await expect(nap).toHaveClass(/is-ready/);
    await expect(page.locator('#prompt')).toHaveText('Tap 💤 to nap in the cardboard box');
    await expect(page.locator('.popup').first()).toContainText('Found: cardboard box');
    await nap.tap();
    await expect(page.locator('#hud')).toHaveClass(/is-napping/);
    await expect(page.locator('#prompt')).toContainText('Napping');
    await expect(page.locator('#nap-count')).toHaveText('1/13', { timeout: 20_000 });
    await expect(page.locator('#hud')).not.toHaveClass(/is-napping/);
    const scored = (await progress(page)).score;
    expect(scored).toBe(25);

    await expect(nap).not.toHaveClass(/is-ready/);
    await nap.tap();
    await expect(page.locator('.toast').last()).toContainText('already napped', { timeout: 20_000 });
    expect((await progress(page)).score).toBe(scored);
    await expect(page.locator('#nap-count')).toHaveText('1/13');
  });

  test('the action button bats mugs, and the mug puzzle explains itself by touch', async ({ page }) => {
    await openGame(page);
    await play(page, { touch: true });
    // Stand on the galley worktop beside the first mug.
    await teleport(page, -13.72, 3.9, 0.45, Math.PI / 2);
    await expect(page.locator('#btn-action')).toHaveAccessibleName('Bat');
    await expect(page.locator('#prompt')).toContainText('Tap 🐾 to bat the');
    await expect(page.locator('#quest')).toContainText('Mugs');
    await expectInsideViewport(page, '#quest');
  });
});

test.describe('mobile: landscape', () => {
  test.use({ viewport: { width: 915, height: 412 } });

  test('start screen, HUD and controls fit a phone held sideways', async ({ page }) => {
    await openGame(page);
    await expectInsideViewport(page, '#btn-play');
    await expectInsideViewport(page, '#start-title');
    await play(page, { touch: true });
    for (const selector of ['#btn-jump', '#btn-action', '#btn-nap', '#joystick-base', '.score-panel', '#timer-panel', '#btn-pause', '#quest', '.hud-chips']) {
      await expectInsideViewport(page, selector);
    }
    await page.evaluate(() => {
      window.__catSim.game.rival.delay = 0;
    });
    await teleport(page, -4.6, 0, 0, Math.PI / 2);
    await waitForChoice(page);
    await expectInsideViewport(page, '#btn-befriend');
    await expectInsideViewport(page, '#btn-fight');

    // Fight messages are the widest thing the HUD shows; nothing may be pushed off-screen.
    await page.locator('#btn-fight').tap();
    await expect(page.locator('.toast').first()).toBeVisible();
    // The fight HUD appears on the frame after the choice; measuring before then found nothing.
    await expect(page.locator('#fight-hud')).toBeVisible();
    for (const selector of ['#fight-hud', '#btn-pause', '#btn-mute', '.score-panel', '.toast >> nth=0']) {
      await expectInsideViewport(page, selector);
    }
  });
});
