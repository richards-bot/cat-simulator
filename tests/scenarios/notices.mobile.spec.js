import { expect, test } from '@playwright/test';

import { openGame, play, teleport, touchSession, waitForChoice } from './helpers.js';
import { CONTROLS, FLOOD_TOASTS, HUD, expectNotice, expectRailClear, expectReachable, floodNotices, goLeftHanded, notices, readRail, watchNotices } from './layout.js';

const QUERY = 'seed=3&quality=low&rival=9999';
/** Biscuit stays away until the test is ready for him, however slow the machine. */
async function summonBiscuit(page) {
  await page.evaluate(() => {
    window.__catSim.game.rival.delay = 0;
  });
  await teleport(page, -4.6, 0, 0, Math.PI / 2);
}
const EVERYTHING = [...HUD, ...CONTROLS];
const tapAction = (page) => () => page.locator('#btn-action').tap();
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

/** The checks every layout has to pass: a rail full of messages that covers no control and no HUD part. */
async function expectFloodHandled(page, { mostToasts }) {
  await watchNotices(page);
  await expectRailClear(page, EVERYTHING);
  await floodNotices(page, tapAction(page));
  await expect(page.locator('#notice-rail .toast').first()).toBeVisible();
  const rail = await expectRailClear(page, EVERYTHING);
  await expectReachable(page, CONTROLS);

  // The controls still work with the rail full: one tap on the action button is one pounce.
  await page.waitForFunction(() => window.__catSim.game.player.pounceCooldown === 0);
  await page.locator('#btn-action').tap();
  await page.waitForFunction(() => window.__catSim.game.player.pounceCooldown > 0);

  for (const text of FLOOD_TOASTS) await expectNotice(page, 'toasts', text);
  const seen = await notices(page);
  expect(seen.mostToasts).toBeLessThanOrEqual(mostToasts);
  expect(seen.mostPopups).toBeLessThanOrEqual(3);
  await expectRailClear(page, EVERYTHING);
  return rail;
}

test.describe('mobile: notifications in portrait', () => {
  test('a rush of messages stays on the left, off the stick and the buttons, right-handed', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    const rail = await expectFloodHandled(page, { mostToasts: 2 });
    const { width } = page.viewportSize();
    expect(rail.slot.right).toBeLessThanOrEqual(width * 0.65);
    expect(errors).toEqual([]);
  });

  test('the same rush with the left-handed layout stays above the buttons under the left thumb', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await goLeftHanded(page);
    const { width } = page.viewportSize();
    for (const selector of ['#btn-action', '#btn-jump', '#btn-nap']) {
      const box = await page.locator(selector).boundingBox();
      expect(box.x + box.width, selector).toBeLessThan(width / 2);
    }
    const rail = await expectFloodHandled(page, { mostToasts: 2 });
    // The buttons are in the rail's own column here, so it has to stop above them.
    const jump = await page.locator('#btn-jump').boundingBox();
    expect(rail.slot.bottom).toBeLessThanOrEqual(jump.y);
    expect(errors).toEqual([]);
  });

  test('the rail makes way for the floating joystick wherever the thumb comes down', async ({ page }) => {
    await openGame(page, QUERY);
    await play(page, { touch: true });
    await watchNotices(page);
    await floodNotices(page, tapAction(page));
    const before = await expectRailClear(page, EVERYTHING);
    const send = await touchSession(page);
    const { width, height } = page.viewportSize();
    // A thumb in the middle of where the rail was, if that is inside the stick's zone; else low in the zone.
    const inZone = (x, y) => x < width * 0.46 && y > height * 0.42;
    const wanted = { x: before.slot.left + 70, y: (before.slot.top + before.slot.bottom) / 2 };
    const thumb = { id: 1, ...(inZone(wanted.x, wanted.y) ? wanted : { x: width * 0.2, y: height * 0.6 }) };
    await send('touchStart', [thumb]);
    await expect(page.locator('#joystick-base')).toHaveClass(/is-active/);
    await expect
      .poll(async () => {
        const rail = await readRail(page, ['#joystick-base']);
        return rail.others.length === 1 && apart(rail.slot, rail.others[0]);
      }, { message: 'the rail stayed under the joystick' })
      .toBe(true);
    await expectReachable(page, ['#btn-action', '#btn-jump', '#btn-nap']);
    await send('touchEnd', []);
    await expectRailClear(page, EVERYTHING);
  });

  test('the cat-flap decision is usable with the rail full, and the fight warning is shown at once', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await watchNotices(page);
    await floodNotices(page, tapAction(page));
    await summonBiscuit(page);
    await expectNotice(page, 'alerts', 'cat flap');
    await waitForChoice(page);
    await expectReachable(page, ['#btn-befriend', '#btn-fight']);
    await page.locator('#btn-fight').tap();
    await page.waitForFunction(() => window.__catSim.state === 'playing');
    await expect(page.locator('#alerts .toast')).toContainText('Fight!');
    await expect(page.locator('#fight-hud')).toBeVisible();
    await expectRailClear(page, EVERYTHING);
    await expectReachable(page, CONTROLS);
    expect(errors).toEqual([]);
  });
});

test.describe('mobile: notifications in landscape', () => {
  test.use({ viewport: { width: 915, height: 412 } });

  test('a rush of messages fits the column under the score panel, clear of both thumbs', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    const rail = await expectFloodHandled(page, { mostToasts: 1 });
    const panel = await page.locator('.score-panel').boundingBox();
    expect(rail.slot.left).toBeCloseTo(panel.x, 0);
    expect(rail.slot.right).toBeCloseTo(panel.x + panel.width, 0);
    expect(rail.slot.top).toBeGreaterThanOrEqual(panel.y + panel.height);
    expect(errors).toEqual([]);
  });

  test('left-handed and sideways: the rail stops above the action button, and the decision still works', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await goLeftHanded(page);
    const rail = await expectFloodHandled(page, { mostToasts: 1 });
    const action = await page.locator('#btn-action').boundingBox();
    expect(rail.slot.bottom).toBeLessThanOrEqual(action.y);

    await summonBiscuit(page);
    await expectNotice(page, 'alerts', 'cat flap');
    await waitForChoice(page);
    await expectReachable(page, ['#btn-befriend', '#btn-fight']);
    await page.locator('#btn-befriend').tap();
    await expect(page.locator('#screen-choice')).toBeHidden();
    await expect(page.locator('#friend')).toBeVisible();
    await expectRailClear(page, EVERYTHING);
    await expectReachable(page, CONTROLS);
    expect(errors).toEqual([]);
  });
});

for (const left of [false, true]) {
  test(`small landscape: upstairs notice is fully readable (${left ? 'left' : 'right'}-handed)`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openGame(page, QUERY);
    await play(page, { touch: true });
    if (left) await goLeftHanded(page);
    await teleport(page, -13.72, 3.9, 0.45, Math.PI / 2);
    await expect(page.locator('#quest')).toContainText('Mugs');
    const card = page.locator('#toasts .toast').filter({ hasText: 'upstairs flat' });
    await expect(card).toBeVisible();
    await expect(card).toHaveText('🏠 The upstairs flat: snacks, mice and puzzles!');
    await testInfo.attach('upstairs-notice', { body: await page.screenshot(), contentType: 'image/png' });
    await expectRailClear(page, EVERYTHING);
    await expectReachable(page, CONTROLS);
  });
}
