import { expect, test } from '@playwright/test';

import { letGameRun, openGame, play, progress, teleport, touchSession } from './helpers.js';
import { CONTROLS, HUD, eatTwoSnacks, expectNotice, expectRailClear, expectReachable, goLeftHanded, watchNotices } from './layout.js';
import { walkRouteByTouch } from './touch-walker.js';

// The litter tray, played with two thumbs.
const QUERY = 'seed=3&quality=low&rival=9999';
const TRAY = { x: -6.55, z: -3.6 };
const MIN_TOUCH_TARGET = 44;
const action = (page) => page.locator('#btn-action');
const tapAction = (page) => () => action(page).tap();

async function expectInsideViewport(page, selector) {
  await expect(page.locator(selector)).toBeVisible();
  const rect = await page.locator(selector).boundingBox();
  const viewport = page.viewportSize();
  expect(rect.x, selector).toBeGreaterThanOrEqual(0);
  expect(rect.y, selector).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width, selector).toBeLessThanOrEqual(viewport.width);
  expect(rect.y + rect.height, selector).toBeLessThanOrEqual(viewport.height);
  return rect;
}

/** The whole visit by taps alone, from standing in the tray with a full tummy. */
async function goAndBury(page) {
  await expect(action(page)).toHaveAccessibleName('Go');
  await expect(page.locator('#prompt')).toHaveText('Tap 😳 to do your business in the litter tray');
  await expectInsideViewport(page, '#tummy');
  const before = (await progress(page)).score;

  await action(page).tap();
  await expect(page.locator('#hud')).toHaveClass(/is-straining/);
  await expect(action(page)).toHaveAccessibleName('Wait');
  await expect(action(page)).toHaveAccessibleName('Bury', { timeout: 20_000 });
  await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to kick litter over it · 0/3');
  await expectInsideViewport(page, '#prompt');
  expect((await progress(page)).score).toBe(before + 18);

  await action(page).tap();
  await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to kick litter over it · 1/3');
  await action(page).tap();
  await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to kick litter over it · 2/3');
  await action(page).tap();
  await expectNotice(page, 'popups', '+6 🧹 Buried like a pro');
  await expect(page.locator('#zoomies')).toHaveText(/^💨 \d+s$/);
  await expect(page.locator('#tummy')).toBeHidden();
  await expect(action(page)).toHaveAccessibleName('Dig');
  const after = await progress(page);
  expect(after.score).toBe(before + 24);
  expect(after.stats).toMatchObject({ litterTrips: 1, litterBuried: 1, litterLeft: 0 });
}

test.describe('mobile: the litter tray by touch', () => {
  test('walks to the tray with two thumbs, taps Go, waits, taps Bury three times and zooms off', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await watchNotices(page);
    await eatTwoSnacks(page, tapAction(page));
    await expect(page.locator('#tummy')).toHaveText('😳 Nature calls');
    await expectNotice(page, 'toasts', 'Nature calls');

    // From the middle of the living room, on foot: nothing but the joystick and a look thumb.
    await teleport(page, -3, 0, -1.6, Math.PI);
    await walkRouteByTouch(page, [
      { x: -5.4, z: -3.2, y: 0 },
      // The whole stopping circle has to be inside the tray's reach (0.45 m).
      { x: -6.45, z: -3.6, radius: 0.15 },
    ]);
    await goAndBury(page);

    // The button is a good size whatever it says, and the full rail sits clear of everything.
    const rect = await expectInsideViewport(page, '#btn-action');
    expect(rect.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    await expectRailClear(page, [...HUD, ...CONTROLS]);
    await expectReachable(page, CONTROLS);
    expect(errors).toEqual([]);
  });

  test('pushing the stick mid-business is stage fright: nothing scored, nothing lost', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await watchNotices(page);
    await eatTwoSnacks(page, tapAction(page));
    await teleport(page, TRAY.x, 0, TRAY.z, Math.PI / 2);
    await expect(action(page)).toHaveAccessibleName('Go');
    const before = (await progress(page)).score;
    await action(page).tap();
    await expect(page.locator('#hud')).toHaveClass(/is-straining/);
    await letGameRun(page, 0.6);

    const send = await touchSession(page);
    const { width, height } = page.viewportSize();
    const stick = { id: 1, x: width * 0.22, y: height * 0.8 };
    await send('touchStart', [stick]);
    await send('touchMove', [{ ...stick, y: stick.y - 70 }]);
    await expectNotice(page, 'popups', 'Stage fright!');
    await send('touchEnd', []);
    await expect(page.locator('#hud')).not.toHaveClass(/is-straining/);
    await expect(page.locator('#tummy')).toHaveText('😳 Nature calls');
    expect((await progress(page)).score).toBe(before);
    expect((await progress(page)).stats.litterTrips).toBe(0);
    expect(errors).toEqual([]);
  });
});

test.describe('mobile: the litter tray in landscape', () => {
  test.use({ viewport: { width: 915, height: 412 } });

  test('the chip, the prompt and the Go and Bury buttons fit a phone held sideways, in either hand', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await watchNotices(page);
    await eatTwoSnacks(page, tapAction(page));
    await teleport(page, TRAY.x, 0, TRAY.z, Math.PI / 2);
    await expect(action(page)).toHaveAccessibleName('Go');
    for (const selector of ['#tummy', '#prompt', '.hud-chips', ...CONTROLS]) await expectInsideViewport(page, selector);
    await expectRailClear(page, [...HUD, ...CONTROLS]);

    await goLeftHanded(page);
    const { width } = page.viewportSize();
    const rect = await expectInsideViewport(page, '#btn-action');
    expect(rect.x + rect.width).toBeLessThan(width / 2);
    for (const selector of ['#tummy', '#prompt', '.hud-chips', ...CONTROLS]) await expectInsideViewport(page, selector);
    await goAndBury(page);
    await expectRailClear(page, [...HUD, ...CONTROLS]);
    await expectReachable(page, CONTROLS);
    expect(errors).toEqual([]);
  });
});


test.describe('mobile: airing guidance on a narrow phone', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('long alternative locations remain legible and inside the viewport', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    for (const [current, blocked, expected] of [
      ['tray', ['tray'], 'flower planter: out in the yard'],
      ['tray', ['tray', 'planter'], 'Gary’s litter tray: upstairs, in Gary’s bedroom'],
      ['gary', ['gary'], 'litter tray: in the corner of your living room, by the bookshelf'],
    ]) {
      const spot = await page.evaluate(({ current, blocked }) => {
        const { litter } = window.__catSim.game;
        litter.tummy = 2;
        for (const item of litter.spots) item.whiff = blocked.includes(item.id) ? 100 : 0;
        return litter.spots.find((item) => item.id === current);
      }, { current, blocked });
      await teleport(page, spot.x, spot.y, spot.z, 0);
      await expect(page.locator('#prompt')).toHaveText(`😷 Still airing — try ${expected}`);
      await expectInsideViewport(page, '#prompt');
      const fits = await page.locator('#prompt').evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight);
      expect(fits).toBe(true);
    }
    expect(errors).toEqual([]);
  });
});
