import { expect, test } from '@playwright/test';

import { openGame, play, teleport, waitForChoice } from './helpers.js';
import { FLOOD_TOASTS, HUD, expectNotice, expectRailClear, expectReachable, floodNotices, notices, readRail, watchNotices } from './layout.js';

const QUERY = 'seed=3&quality=low&rival=9999';
/** Biscuit stays away until the test is ready for him, however slow the machine. */
async function summonBiscuit(page) {
  await page.evaluate(() => {
    window.__catSim.game.rival.delay = 0;
  });
  await teleport(page, -4.6, 0, 0, Math.PI / 2);
}
const pressE = (page) => () => page.keyboard.press('KeyE');

test.describe('desktop: notifications keep to the left', () => {
  test('messages and score lines stack down the left edge, under the HUD, and leave the view clear', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page);
    await watchNotices(page);
    const empty = await expectRailClear(page, HUD);
    expect(empty.toasts).toEqual([]);

    await floodNotices(page, pressE(page));
    const rail = await expectRailClear(page, HUD);
    const { width, height } = page.viewportSize();
    // A column down the left, well short of the middle, starting below the score panel and chips.
    expect(rail.slot.right).toBeLessThan(width * 0.3);
    expect(rail.slot.top).toBeGreaterThan((await page.locator('.hud-chips').boundingBox()).y);
    expect(rail.slot.bottom).toBeLessThanOrEqual(height);
    // Every card and score line on screen is inside the rail, on the left.
    for (const selector of ['.toast', '.popup']) {
      for (const box of await page.locator(selector).evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().right))) {
        expect(box, selector).toBeLessThan(width / 2 - 36);
      }
    }

    // Nothing was lost in the rush: each message got its turn, never more than two at once.
    for (const text of FLOOD_TOASTS) await expectNotice(page, 'toasts', text);
    const seen = await notices(page);
    expect(seen.mostToasts).toBeLessThanOrEqual(2);
    expect(seen.mostPopups).toBeLessThanOrEqual(3);
    expect(seen.popups.some((text) => text.includes('Kibble'))).toBe(true);
    expect(seen.popups.filter((text) => text.includes('New territory'))).toHaveLength(2);
    expect(seen.alerts).toEqual([]);

    // And they clear away again by themselves.
    await expect(page.locator('.toast')).toHaveCount(0, { timeout: 20_000 });
    await expect(page.locator('.popup')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('messages are announced politely, warnings assertively, and score lines not at all', async ({ page }) => {
    await openGame(page, QUERY);
    await play(page);
    await expect(page.locator('#toasts')).toHaveAttribute('role', 'status');
    await expect(page.locator('#toasts')).toHaveAttribute('aria-live', 'polite');
    await expect(page.locator('#alerts')).toHaveAttribute('role', 'alert');
    await expect(page.locator('#alerts')).toHaveAttribute('aria-live', 'assertive');
    await expect(page.locator('#popups')).toHaveAttribute('aria-hidden', 'true');
    // The rail never takes a click meant for the game.
    expect(await page.locator('#notice-rail').evaluate((rail) => getComputedStyle(rail).pointerEvents)).toBe('none');
  });

  test('with reduced motion, messages still arrive, stay readable and clear away', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openGame(page, QUERY);
    await play(page);
    await watchNotices(page);
    await floodNotices(page, pressE(page));
    await expectRailClear(page, HUD);
    for (const text of FLOOD_TOASTS) await expectNotice(page, 'toasts', text);
    const toast = page.locator('.toast').last();
    await expect(toast).toBeVisible();
    expect(await toast.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');
    await expect(page.locator('.popup')).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.toast')).toHaveCount(0, { timeout: 20_000 });
  });

  test('a warning jumps the queue, and the cat-flap decision stays in the middle and usable', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page);
    await watchNotices(page);
    await floodNotices(page, pressE(page));
    await summonBiscuit(page);

    // Biscuit's arrival is shown at once in the warning lane, while ordinary messages are still queuing.
    await expectNotice(page, 'alerts', 'cat flap');
    await expectRailClear(page, HUD);
    await waitForChoice(page);

    // The decision is a dialog in the middle of the screen; the rail is beside it, not over it.
    const { width, height } = page.viewportSize();
    const dialog = await page.locator('#choice-dialog').boundingBox();
    expect(dialog.x).toBeLessThan(width / 2);
    expect(dialog.x + dialog.width).toBeGreaterThan(width / 2);
    expect(dialog.y).toBeLessThan(height / 2);
    expect(dialog.y + dialog.height).toBeGreaterThan(height / 2);
    await expectReachable(page, ['#btn-befriend', '#btn-fight']);

    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => window.__catSim.state === 'playing');
    await expectNotice(page, 'alerts', 'Fight!');
    await expect(page.locator('#alerts .toast')).toContainText('Fight!');
    await expect(page.locator('#fight-hud')).toBeVisible();
    const rail = await expectRailClear(page, HUD);
    // The warning is the first thing in the rail.
    const alert = await page.locator('#alerts .toast').boundingBox();
    expect(alert.y).toBeLessThan(rail.slot.top + 4);
    expect((await readRail(page)).alerts).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});
