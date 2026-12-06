import { expect, test } from '@playwright/test';

import { openGame, play, progress, snapshot, teleport, touchSession } from './helpers.js';
import { walkRouteByTouch } from './touch-walker.js';

const QUERY = 'seed=3&quality=low&rival=9999';
const MIN_TOUCH_TARGET = 44;
const action = (page) => page.locator('#btn-action');
const startSettings = (page) => page.locator('#screen-start .settings');

async function box(page, selector) {
  await expect(page.locator(selector)).toBeVisible();
  return page.locator(selector).boundingBox();
}

async function expectInsideViewport(page, selector) {
  const rect = await box(page, selector);
  const viewport = page.viewportSize();
  expect(rect.x, selector).toBeGreaterThanOrEqual(0);
  expect(rect.y, selector).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width, selector).toBeLessThanOrEqual(viewport.width);
  expect(rect.y + rect.height, selector).toBeLessThanOrEqual(viewport.height);
  return rect;
}

async function expectAllApart(page, selectors) {
  const rects = await Promise.all(selectors.map((selector) => box(page, selector)));
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i];
      const b = rects[j];
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${selectors[i]} overlaps ${selectors[j]}`).toBe(true);
    }
  }
}

const CONTROLS = ['#joystick-base', '#btn-action', '#btn-jump', '#btn-nap'];
const HUD = ['.score-panel', '#timer-panel', '.hud-buttons', '.hud-chips', '#scent', '#quest', '#coach'];

test.describe('mobile: mischief by touch', () => {
  test('walks to the cat tree with two thumbs, rakes it with the action button and gets the zoomies', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await expect(action(page)).toHaveAccessibleName('Pounce');

    // From where the game starts, on foot: nothing but the joystick and a look thumb.
    await walkRouteByTouch(page, [
      { x: -4.6, z: -3.0, y: 0 },
      // The whole stopping circle has to be within a paw's reach (1 m) of the post in the back corner.
      { x: -4.6, z: -3.85, radius: 0.12 },
    ]);
    await expect(action(page)).toHaveAccessibleName('Scratch');
    await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to scratch the cat-tree post · 0/3');
    const before = (await progress(page)).score;

    await action(page).tap();
    await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to scratch the cat-tree post · 1/3');
    await action(page).tap();
    await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to scratch the cat-tree post · 2/3');
    await action(page).tap();
    await expect(page.locator('.popup', { hasText: '+15 💨 Zoomies!' })).toBeVisible();
    await expect(page.locator('#zoomies')).toHaveText(/^💨 \d+s$/);
    await expect(action(page)).toHaveAccessibleName('Pounce');
    expect((await progress(page)).score).toBe(before + 15);

    // The new chips fit on a phone and sit clear of everything else, zoomies chip included.
    await expectInsideViewport(page, '#zoomies');
    await expectInsideViewport(page, '.hud-chips');
    await expectAllApart(page, ['.score-panel', '#timer-panel', '.hud-buttons', '.hud-chips', '#scent', '#quest', ...CONTROLS]);

    // Pushing the stick all the way now outruns an ordinary sprint (4.4 m/s).
    const send = await touchSession(page);
    const { width, height } = page.viewportSize();
    const stick = { id: 1, x: width * 0.22, y: height * 0.8 };
    await teleport(page, -3, 0, -2.5, Math.PI);
    await send('touchStart', [stick]);
    await send('touchMove', [{ ...stick, y: stick.y - 80 }]);
    await page.waitForFunction(() => Math.hypot(window.__catSim.game.player.vx, window.__catSim.game.player.vz) > 5.5);
    await send('touchEnd', []);
    expect(errors).toEqual([]);
  });

  test('the action button becomes Knock off beside something on a ledge, and one tap sends it over', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await page.evaluate(() => {
      window.__catSim.game.foods.find((food) => food.id === 'cheese').eaten = true;
    });
    await teleport(page, 4.3, 0.75, -2.2, -Math.PI / 2, -0.3);
    await expect(action(page)).toHaveAccessibleName('Knock off');
    await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to knock the pepper mill off');
    await expectInsideViewport(page, '#prompt');

    await action(page).tap();
    await expect(page.locator('.popup', { hasText: '+10 🧂 Knocked off: pepper mill 1/9' })).toBeVisible();
    await expect(page.locator('#knock-count')).toHaveText('1/9');
    await expect(action(page)).toHaveAccessibleName('Pounce');
    expect((await snapshot(page)).score).toBe(10);
    expect(errors).toEqual([]);
  });
  test('zoomies score also survives a crowded rail', async ({ page }) => {
    await openGame(page, QUERY);
    await play(page, { touch: true });
    await page.addStyleTag({ content: '#notice-rail { max-height: 110px !important; }' });
    await teleport(page, -4.6, 0, -3.85, 0);
    await expect(action(page)).toHaveAccessibleName('Scratch');
    for (const count of [1, 2]) {
      await action(page).tap();
      await expect(page.locator('#prompt')).toContainText(`${count}/3`);
    }
    await action(page).tap();
    await expect(page.locator('#toasts .toast')).toContainText('zoomies');
    await expect(page.locator('.popup', { hasText: '+15 💨 Zoomies!' })).toBeVisible({ timeout: 20_000 });
    expect((await progress(page)).score).toBe(15);
  });

  test('a score line waits for a crowded rail instead of being discarded', async ({ page }) => {
    test.setTimeout(90_000);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await openGame(page, QUERY);
    await play(page, { touch: true });
    // Model the short slot produced by the hosted runner's font metrics.
    await page.addStyleTag({ content: '#notice-rail { max-height: 110px !important; }' });
    await page.evaluate(() => { window.__catSim.game.foods.find((food) => food.id === 'cheese').eaten = true; });
    await teleport(page, 4.3, 0.75, -2.2, -Math.PI / 2, -0.3);
    await expect(action(page)).toHaveAccessibleName('Knock off');
    await action(page).tap();
    await expect(page.locator('#toasts .toast')).toContainText('too near the edge');
    const popup = page.locator('.popup', { hasText: '+10 🧂 Knocked off: pepper mill 1/9' });
    await expect(popup).toBeVisible({ timeout: 15_000 });
    expect(await popup.evaluate((node) => {
      const rail = document.querySelector('#notice-rail');
      return rail.scrollHeight <= rail.clientHeight + 1 && node.scrollWidth <= node.clientWidth + 1;
    })).toBe(true);
    expect((await snapshot(page)).score).toBe(10);
  });
});

test.describe('mobile: coach tips and comfort settings', () => {
  test('the first tip is worded for thumbs, fits the screen and clears when the view is dragged', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await expect(page.locator('#coach')).toHaveText('👀 Drag the view with one thumb to look around');
    await expectInsideViewport(page, '#coach');
    await expectAllApart(page, [...HUD, ...CONTROLS]);

    const send = await touchSession(page);
    const { width, height } = page.viewportSize();
    const thumb = { id: 2, x: width * 0.7, y: height * 0.45 };
    await send('touchStart', [thumb]);
    for (let step = 1; step <= 6; step += 1) await send('touchMove', [{ ...thumb, x: thumb.x - step * 25 }]);
    await send('touchEnd', []);
    await expect(page.locator('#coach')).toHaveText('🐾 Drag the stick to walk — push it all the way to run');
    await expectInsideViewport(page, '#coach');
    await expectAllApart(page, [...HUD, ...CONTROLS]);

    // The jump button teaches the third lesson even though the second is not done: it is skipped later.
    await page.locator('#btn-jump').tap();
    await expect(page.locator('#coach')).toHaveText('🐾 Drag the stick to walk — push it all the way to run');
    expect(errors).toEqual([]);
  });

  test('left-handed layout swaps the stick and the buttons, still works with two thumbs, and is remembered', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await startSettings(page).locator('summary').tap();
    for (const label of ['Look speed', 'Invert up / down look', 'Left-handed touch controls', 'Show how-to-play tips']) {
      const rect = await startSettings(page).locator('label', { hasText: label }).boundingBox();
      expect(rect.height, label).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    }
    await startSettings(page).getByLabel('Left-handed touch controls').check();
    await page.locator('#btn-play').scrollIntoViewIfNeeded();
    await play(page, { touch: true });

    const { width, height } = page.viewportSize();
    const stickBox = await expectInsideViewport(page, '#joystick-base');
    expect(stickBox.x).toBeGreaterThan(width / 2);
    for (const selector of ['#btn-action', '#btn-jump', '#btn-nap']) {
      const rect = await expectInsideViewport(page, selector);
      expect(rect.x + rect.width, selector).toBeLessThan(width / 2);
      expect(rect.width, selector).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      expect(rect.height, selector).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    }
    await expectAllApart(page, [...HUD, ...CONTROLS]);

    // Right thumb on the stick, left thumb looking: the cat walks forward and turns.
    const send = await touchSession(page);
    const stick = { id: 1, x: width * 0.78, y: height * 0.8 };
    const look = { id: 2, x: width * 0.3, y: height * 0.45 };
    const before = await snapshot(page);
    await send('touchStart', [stick]);
    const pushed = { ...stick, y: stick.y - 70 };
    await send('touchMove', [pushed]);
    await page.waitForFunction((z) => window.__catSim.game.player.z > z + 0.3, before.player.z);
    await send('touchStart', [pushed, look]);
    for (let step = 1; step <= 6; step += 1) await send('touchMove', [pushed, { ...look, x: look.x - step * 14 }]);
    await page.waitForFunction((yaw) => window.__catSim.game.player.yaw > yaw + 0.2, before.player.yaw);
    await send('touchEnd', []);

    // A tap on the (now left-hand) jump button still jumps.
    await page.waitForFunction(() => window.__catSim.game.player.onGround);
    await page.locator('#btn-jump').tap();
    await page.waitForFunction(() => window.__catSim.game.player.y > 0.3);

    // Remembered next time the page is opened.
    await page.reload();
    await play(page, { touch: true });
    expect((await box(page, '#joystick-base')).x).toBeGreaterThan(width / 2);
    expect(errors).toEqual([]);
  });
});

test.describe('mobile: landscape', () => {
  test.use({ viewport: { width: 915, height: 412 } });

  test('coach tip, mischief chip and zoomies chip fit a phone held sideways, in either hand', async ({ page }) => {
    await openGame(page, QUERY);
    await play(page, { touch: true });
    await page.evaluate(() => {
      window.__catSim.game.zoomies = 9;
    });
    for (const selector of ['#coach', '#zoomies', '#knock-count', '.hud-chips', ...CONTROLS]) await expectInsideViewport(page, selector);
    await expectAllApart(page, [...HUD, ...CONTROLS]);

    await page.locator('#btn-pause').tap();
    await page.locator('#screen-pause .settings summary').tap();
    await page.locator('#screen-pause .settings').getByLabel('Left-handed touch controls').check();
    await page.locator('#btn-resume').tap();
    await page.waitForFunction(() => window.__catSim.state === 'playing');
    await page.evaluate(() => {
      window.__catSim.game.zoomies = 9;
    });
    for (const selector of ['#coach', '#zoomies', ...CONTROLS]) await expectInsideViewport(page, selector);
    await expectAllApart(page, [...HUD, ...CONTROLS]);
  });
});
