import { expect, test } from '@playwright/test';

import { garyState, letGameRun, lookAtBox, openGame, play, progress, snapshot, teleport, yawTowards } from './helpers.js';
import { walkRouteByTouch } from './touch-walker.js';

const UPSTAIRS = 3;
const QUERY = 'seed=3&quality=low&rival=9999';
const GARY = { x: -17.9, z: 0.4 };
const BESIDE = { x: -18.35, z: -0.15 };
const action = (page) => page.locator('#btn-action');

async function expectApart(page, first, second) {
  const a = await page.locator(first).boundingBox();
  const b = await page.locator(second).boundingBox();
  const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  expect(apart, `${first} overlaps ${second}`).toBe(true);
}

test.describe('mobile: Gary and his gifts by touch', () => {
  test('the action button picks up the rubber duck, it is carried by joystick to Gary, given, and then he is nudged over', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, QUERY);
    await play(page, { touch: true });
    await teleport(page, -15.3, UPSTAIRS, 0.5, 0);
    await expect(action(page)).toHaveAccessibleName('Pick up');
    await expect(page.locator('#prompt')).toHaveText('Tap 🎁 to pick up the rubber duck');
    const before = (await progress(page)).score;

    await action(page).tap();
    await expect(page.locator('.popup', { hasText: '🦆 Picked up: rubber duck' })).toBeVisible();
    await expect(page.locator('#carry')).toHaveText('🦆 Carrying the rubber duck');
    await expect(action(page)).toHaveAccessibleName('Pounce');
    // The new chip fits on a phone without covering anything else.
    const viewport = page.viewportSize();
    const chip = await page.locator('#carry').boundingBox();
    expect(chip.x).toBeGreaterThanOrEqual(0);
    expect(chip.x + chip.width).toBeLessThanOrEqual(viewport.width);
    for (const other of ['.score-panel', '#timer-panel', '#quest', '#btn-action', '#btn-jump', '#btn-nap', '#joystick-base']) await expectApart(page, '#carry', other);

    // Out of the bathroom, along the hallway and in to Gary, with two thumbs.
    await walkRouteByTouch(page, [
      { x: -15.3, z: -1.6, y: UPSTAIRS },
      { x: -18.7, z: -1.6, y: UPSTAIRS },
      { x: -18.7, z: -0.5, y: UPSTAIRS },
      // Gary's reach ends 0.14 m beyond this spot, so the cat has to stop closer to it than a waypoint usually asks.
      { x: BESIDE.x, z: BESIDE.z, y: UPSTAIRS, radius: 0.1 },
    ]);
    expect((await garyState(page)).carrying).toBe('duck');
    expect((await progress(page)).score).toBe(before);
    await expect(action(page)).toHaveAccessibleName('Give');
    await expect(page.locator('#prompt')).toHaveText('Tap 🎁 to give Gary the rubber duck');

    await action(page).tap();
    await expect(page.locator('.popup', { hasText: '+10 🦆 Gift for Gary! 1/5' })).toBeVisible();
    await expect(page.locator('#carry')).toBeHidden();
    expect((await progress(page)).score).toBe(before + 10);

    await expect(action(page)).toHaveAccessibleName('Nudge');
    await expect(page.locator('#prompt')).toHaveText('Tap 🐾 to give Gary a gentle nudge');
    await action(page).tap();
    await expect(page.locator('.popup', { hasText: '+10 🙃 Flop! Belly up' })).toBeVisible();
    await page.waitForFunction(() => window.__catSim.game.gary.state === 'belly' && window.__catSim.garyRoll > 2.9);
    await expect(action(page)).toHaveAccessibleName('Pounce');
    await page.waitForFunction(() => window.__catSim.game.gary.state === 'loaf' && Math.abs(window.__catSim.garyRoll) < 0.05, null, { timeout: 30_000 });

    // Tapping away at him afterwards earns nothing more and never turns into a fight.
    for (let i = 0; i < 3; i += 1) {
      await teleport(page, BESIDE.x, UPSTAIRS, BESIDE.z, yawTowards(BESIDE, GARY), -0.2);
      await action(page).tap();
      await letGameRun(page, 0.4);
    }
    const after = await snapshot(page);
    expect(after.score).toBe(before + 20);
    expect(after.stats.hitsTaken).toBe(0);
    expect(after.stats.giftsGiven).toBe(1);
    expect(after.rival.state).toBe('outside');
    await expect(page.locator('#fight-hud')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('the big world map fills the bedroom wall on a phone screen too', async ({ page }) => {
    await openGame(page, QUERY);
    await play(page, { touch: true });
    await teleport(page, -16.7, UPSTAIRS, 0.9, Math.PI / 2, 0.45);
    await letGameRun(page);
    const map = await lookAtBox(page, [
      [-19.44, UPSTAIRS + 0.62, 0.05],
      [-19.44, UPSTAIRS + 0.62, 2.57],
      [-19.44, UPSTAIRS + 2.56, 0.05],
      [-19.44, UPSTAIRS + 2.56, 2.57],
    ]);
    expect(map.inFront).toBe(true);
    expect(map.box.u1 - map.box.u0).toBeGreaterThan(0.5);
    expect(map.share.ocean).toBeGreaterThan(0.5);
    expect(map.share.land).toBeGreaterThan(0.08);
  });
});
