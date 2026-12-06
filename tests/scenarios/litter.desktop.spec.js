import { expect, test } from '@playwright/test';

import { creepTo, letGameRun, openGame, play, progress, teleport, walkRouteByKeyboard } from './helpers.js';
import { HUD, eatTwoSnacks, expectNotice, expectRailClear, notices, watchNotices } from './layout.js';

// The litter tray, played with keyboard and mouse.
const QUERY = 'seed=3&quality=low&rival=9999';
const TRAY = { x: -6.55, z: -3.6 };
const prompt = (page) => page.locator('#prompt');
const pressE = (page) => () => page.keyboard.press('KeyE');
const litter = (page) =>
  page.evaluate(() => {
    const { litter: state, zoomies } = window.__catSim.game;
    return { tummy: state.tummy, phase: state.phase, zoomies, spots: state.spots.map(({ id, used, whiff, mounds }) => ({ id, used, whiff, mounds })) };
  });

test.describe('desktop: the litter tray', () => {
  test('two snacks, a walk to the tray, a moment of concentration, three kicks and the zoomies', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await openGame(page, QUERY);
    await play(page);
    await watchNotices(page);
    await expect(page.locator('#tummy')).toBeHidden();

    await eatTwoSnacks(page, pressE(page));
    await expect(page.locator('#tummy')).toHaveText('😳 Nature calls');
    await expectNotice(page, 'toasts', 'Nature calls — there is a litter tray in the corner of your living room');

    // Back to the middle of the living room, then to the tray on foot: W, Shift, arrows and mouse.
    await teleport(page, -3, 0, -1.6, Math.PI);
    await walkRouteByKeyboard(page, [{ x: -5.4, z: -3.2 }]);
    await creepTo(page, TRAY, 0.2);
    await expect(prompt(page)).toHaveText('Press E to do your business in the litter tray');
    const before = (await progress(page)).score;

    await page.keyboard.press('KeyE');
    await expect(page.locator('#hud')).toHaveClass(/is-straining/);
    await expect(prompt(page)).toHaveText(/^😳 (A moment, please…|Do not look at me\.|Concentrating…)$/);
    expect((await litter(page)).phase).toBe('going');
    // Impatience changes nothing: no pounce, no points, no hurry.
    await page.keyboard.press('KeyE');
    expect((await progress(page)).score).toBe(before);

    await expect(prompt(page)).toHaveText('Press E to kick litter over it · 0/3', { timeout: 20_000 });
    await expect(page.locator('#hud')).not.toHaveClass(/is-straining/);
    await expectNotice(page, 'popups', '+18 ✨ Business concluded · new spot!');
    await expectNotice(page, 'toasts', 'A modest but sincere effort. In the tray, just as the humans hoped.');
    expect((await progress(page)).score).toBe(before + 18);
    await expect(page.locator('#tummy')).toBeHidden();

    await page.keyboard.press('KeyE');
    await expect(prompt(page)).toHaveText('Press E to kick litter over it · 1/3');
    await page.keyboard.press('KeyE');
    await expect(prompt(page)).toHaveText('Press E to kick litter over it · 2/3');
    await page.keyboard.press('KeyE');
    await expectNotice(page, 'popups', '+6 🧹 Buried like a pro');
    await expectNotice(page, 'popups', '💨 Poo-phoria!');
    await expect(page.locator('#zoomies')).toHaveText(/^💨 \d+s$/);
    await expect(page.locator('#hud')).toHaveClass(/is-zooming/);
    const after = await progress(page);
    expect(after.score).toBe(before + 24);
    expect(after.stats).toMatchObject({ litterTrips: 1, litterBuried: 1, litterLeft: 0 });
    expect((await litter(page)).spots[0]).toMatchObject({ id: 'tray', used: true, mounds: 1, whiff: 0 });
    await expectRailClear(page, HUD);

    // Nothing more to be had here: the same key just digs, for no points, however often it is pressed.
    await expect(prompt(page)).toHaveText('Press E to dig in the litter tray');
    for (let i = 0; i < 6; i += 1) await page.keyboard.press('KeyE');
    await letGameRun(page, 1);
    await expectNotice(page, 'toasts', 'nothing to put in it. Eat 2 more snacks first.');
    expect((await progress(page)).score).toBe(after.score);
    expect((await notices(page)).toasts.filter((text) => text.includes('nothing to put in it'))).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('moving mid-business is stage fright; walking off afterwards leaves it to air, and the day is summed up', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page);
    await watchNotices(page);
    await eatTwoSnacks(page, pressE(page));
    await teleport(page, TRAY.x, 0, TRAY.z, Math.PI / 2);
    await expect(prompt(page)).toHaveText('Press E to do your business in the litter tray');
    const before = (await progress(page)).score;

    await page.keyboard.press('KeyE');
    await expect(page.locator('#hud')).toHaveClass(/is-straining/);
    await letGameRun(page, 0.6);
    await page.keyboard.down('KeyW');
    await expectNotice(page, 'popups', 'Stage fright!');
    await page.keyboard.up('KeyW');
    await expect(page.locator('#hud')).not.toHaveClass(/is-straining/);
    expect((await litter(page)).tummy).toBe(2);
    expect((await progress(page)).score).toBe(before);
    await expect(page.locator('#tummy')).toBeVisible();

    // Second attempt, held still this time; then off without burying it.
    await teleport(page, TRAY.x, 0, TRAY.z, Math.PI / 2);
    await expect(prompt(page)).toHaveText('Press E to do your business in the litter tray');
    await page.keyboard.press('KeyE');
    await expect(prompt(page)).toHaveText('Press E to kick litter over it · 0/3', { timeout: 20_000 });
    const paid = (await progress(page)).score;
    expect(paid).toBe(before + 18);
    await teleport(page, -3, 0, -1.6, Math.PI);
    await expectNotice(page, 'toasts', 'The litter tray needs a while to air.');
    await expect(page.locator('#zoomies')).toBeVisible();
    expect((await progress(page)).stats).toMatchObject({ litterTrips: 1, litterBuried: 0, litterLeft: 1 });
    expect((await progress(page)).score).toBe(paid);

    // Back at the tray it is out of use, and says so; the key is an ordinary pounce there.
    await teleport(page, TRAY.x, 0, TRAY.z, Math.PI / 2);
    await expect(prompt(page)).toHaveText('😷 The litter tray needs a while to air');
    expect((await litter(page)).spots[0].whiff).toBeGreaterThan(0);

    // When the humans come home, the end-of-day screen tells on the cat.
    await page.evaluate(() => {
      window.__catSim.game.remaining = 0.05;
    });
    await expect(page.locator('#screen-over')).toBeVisible();
    await expect(page.locator('#over-litter')).toHaveText('You did your business once and buried none of it. The humans have some discoveries ahead.');
    expect(errors).toEqual([]);
  });

  test('the flower planter and Gary’s tray count too, and the pause screen says where they are', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page);
    await watchNotices(page);
    await eatTwoSnacks(page, pressE(page));

    // The planter in the yard: a nap spot as well, but with a full tummy E has other ideas.
    await teleport(page, -8.3, 0.42, -4.5, 0);
    await expect(prompt(page)).toHaveText('Press E to do your business in the flower planter');
    await page.keyboard.press('KeyP');
    await expect(page.locator('#screen-pause')).toBeVisible();
    await expect(page.locator('#pause-hints')).toContainText('Nature calls: litter tray (the corner of your living room, by the bookshelf)');
    await expect(page.locator('#pause-hints')).toContainText('Gary’s litter tray (upstairs, in Gary’s bedroom)');
    await page.locator('#btn-resume').click();
    await page.waitForFunction(() => window.__catSim.state === 'playing');

    await page.keyboard.press('KeyE');
    await expect(prompt(page)).toHaveText('Press E to kick litter over it · 0/3', { timeout: 20_000 });
    await expectNotice(page, 'toasts', 'Right among the flowers. The neighbours will blame a fox.');
    // One kick per press, each one seen before the next: a real paw is no faster.
    for (let kick = 1; kick <= 3; kick += 1) {
      await page.keyboard.press('KeyE');
      await page.waitForFunction((wanted) => {
        const { phase, kicks } = window.__catSim.game.litter;
        return phase === 'idle' || kicks >= wanted;
      }, kick);
    }
    await expectNotice(page, 'popups', 'Buried like a pro');
    expect((await litter(page)).spots.find((spot) => spot.id === 'planter')).toMatchObject({ used: true, mounds: 1 });
    // Empty again, the planter is just a place to nap.
    await expect(prompt(page)).toHaveText('Press Q to nap in the flower planter');
    expect(errors).toEqual([]);
  });
});
