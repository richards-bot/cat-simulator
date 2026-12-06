import { expect, test } from '@playwright/test';

import { creepTo, letGameRun, openGame, play, progress, snapshot, teleport, turnToFace, walkRouteByKeyboard } from './helpers.js';

// Cat mischief, played with keyboard and mouse. The first two scenarios never move the cat through
// the debug hook: they start from the Play button and only read the game to know where the cat is.
const QUERY = 'seed=3&quality=low&rival=9999';
const TABLE_TOP = 0.42;
const prompt = (page) => page.locator('#prompt');
const cat = async (page) => (await snapshot(page)).player;

test.describe('desktop: mischief on foot from the start', () => {
  test('jumps onto the coffee table, eats the sausage and bats the TV remote off the end', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await openGame(page, QUERY);
    await play(page);
    await expect(page.locator('#knock-count')).toHaveText('0/9');

    // Round to the end of the table, face along it, and hop on.
    await walkRouteByKeyboard(page, [{ x: -4.0, z: -0.2 }]);
    await creepTo(page, { x: -3.85, z: 0.6 });
    await turnToFace(page, { x: -2.6, z: 0.6 });
    await page.keyboard.down('KeyW');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__catSim.game.player.x > -3.62);
    await page.keyboard.up('KeyW');
    await page.waitForFunction(() => window.__catSim.game.player.onGround);
    expect((await cat(page)).y).toBeCloseTo(TABLE_TOP, 1);

    // Snack first: the same key eats what is in reach before it bats anything.
    await expect(prompt(page)).toHaveText('Press E to eat the sausage');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: 'Sausage' })).toBeVisible();

    await creepTo(page, { x: -2.95, z: 0.62 }, 0.25);
    expect((await cat(page)).y).toBeCloseTo(TABLE_TOP, 1);
    await expect(prompt(page)).toHaveText('Press E to knock the TV remote off');
    const before = (await progress(page)).score;
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: '+10 📺 Knocked off: TV remote 1/9' })).toBeVisible();
    await expect(page.locator('.toast', { hasText: '8 more things are sitting too near an edge' })).toBeVisible();
    await expect(page.locator('#knock-count')).toHaveText('1/9');
    expect((await progress(page)).score).toBe(before + 10);

    // It is on the floor now, and stays there: E is an ordinary pounce again and pays nothing.
    await expect(prompt(page)).toBeHidden();
    const fallen = await page.evaluate(() => window.__catSim.game.mischief.items.find((item) => item.id === 'remote').down);
    expect(fallen).toBe(true);
    await page.keyboard.press('KeyE');
    await letGameRun(page, 0.8);
    expect((await progress(page)).score).toBe(before + 10);
    expect((await progress(page)).stats.knockedOff).toBe(1);
    expect(errors).toEqual([]);
  });

  test('rakes the cat-tree post three times with E, gets the zoomies and runs faster than a sprint', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await openGame(page, QUERY);
    await play(page);
    await walkRouteByKeyboard(page, [{ x: -4.6, z: -3.0 }]);
    // Close enough that the whole stopping circle is within a paw's reach of the post.
    await creepTo(page, { x: -4.6, z: -3.85 }, 0.12);

    const before = (await progress(page)).score;
    for (let stroke = 0; stroke < 3; stroke += 1) {
      await expect(prompt(page)).toHaveText(`Press E to scratch the cat-tree post · ${stroke}/3`);
      await page.keyboard.press('KeyE');
      // A rake is never a pounce: the cat stays where it is.
      await page.waitForFunction((n) => window.__catSim.game.mischief.posts[0].strokes === n % 3, stroke + 1);
    }
    await expect(page.locator('.popup', { hasText: '+15 💨 Zoomies!' })).toBeVisible();
    await expect(page.locator('#zoomies')).toHaveText(/^💨 \d+s$/);
    await expect(page.locator('#hud')).toHaveClass(/is-zooming/);
    expect((await progress(page)).score).toBe(before + 15);
    // The post is resting, so the prompt is gone and the action is a pounce again.
    await expect(prompt(page)).toBeHidden();

    // Run the length of the room: top speed is well beyond what Shift alone can do (4.4 m/s).
    await turnToFace(page, { x: -1.0, z: -2.6 });
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    const fastest = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let best = 0;
          const watch = () => {
            const { player, zoomies } = window.__catSim.game;
            best = Math.max(best, Math.hypot(player.vx, player.vz));
            if (player.x > -2.2 || zoomies <= 0) resolve(best);
            else requestAnimationFrame(watch);
          };
          watch();
        }),
    );
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
    expect(fastest).toBeGreaterThan(5.5);
    expect(fastest).toBeLessThan(6.4);

    // They wear off, and say so.
    await expect(page.locator('#zoomies')).toBeHidden({ timeout: 40_000 });
    await expect(page.locator('#hud')).not.toHaveClass(/is-zooming/);
    await expect(page.locator('.toast', { hasText: 'zoomies have passed' })).toBeVisible();
    expect((await progress(page)).stats.zoomies).toBe(1);
    expect(errors).toEqual([]);
  });
});

test.describe('desktop: mischief around the world', () => {
  test('a thing knocked off a table is counted on the HUD and on the end screen', async ({ page }) => {
    const errors = await openGame(page, 'seed=3&quality=low&rival=9999&time=14');
    await play(page);
    await page.evaluate(() => {
      window.__catSim.game.foods.find((food) => food.id === 'cheese').eaten = true;
    });

    // Up on the dining table beside the pepper mill.
    await teleport(page, 4.3, 0.75, -2.2, -Math.PI / 2, -0.3);
    await expect(prompt(page)).toHaveText('Press E to knock the pepper mill off');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: 'Knocked off: pepper mill 1/9' })).toBeVisible();
    await expect(page.locator('#knock-count')).toHaveText('1/9');

    await expect(page.locator('#screen-over')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#over-knocked')).toHaveText('1/9');
    expect(errors).toEqual([]);
  });

  test('the pause notebook lists what is still on a ledge and which posts are unscratched', async ({ page }) => {
    await openGame(page, QUERY);
    await play(page);
    await page.keyboard.press('KeyP');
    const hints = page.locator('#pause-hints');
    await expect(hints).toContainText('Too near an edge (0/9 knocked off)');
    await expect(hints).toContainText('📺 TV remote (coffee table)');
    await expect(hints).toContainText('Scratch for the zoomies');
    await expect(hints).toContainText('fence post (north end of the yard)');
  });
});
