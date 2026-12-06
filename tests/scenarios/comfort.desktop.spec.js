import { expect, test } from '@playwright/test';

import { openGame, play, snapshot } from './helpers.js';

const QUERY = 'seed=3&quality=low&rival=9999';
const MOUSE_SENSITIVITY = 0.0023;
const coach = (page) => page.locator('#coach');
const startSettings = (page) => page.locator('#screen-start .settings');
const pauseSettings = (page) => page.locator('#screen-pause .settings');
const view = async (page) => {
  const { yaw, pitch } = (await snapshot(page)).player;
  return { yaw, pitch };
};

/**
 * Waits, with real mouse movement, until the captured mouse is actually steering the view: the
 * game ignores the mouse for a moment after pointer lock engages, however long that takes on a
 * slow machine. Then lets the view come to rest so the next movement can be measured cleanly.
 */
async function mouseSteers(page, at) {
  await page.waitForFunction(() => window.__catSim.state === 'playing' && document.pointerLockElement !== null);
  await page.mouse.move(at.x, at.y);
  // Nudge further each try, so a nudge the game ignored cannot be cancelled by the next one.
  let nudge = 0;
  await expect(async () => {
    const before = (await view(page)).yaw;
    nudge += 6;
    await page.mouse.move(at.x + nudge, at.y);
    await page.waitForFunction((yaw) => window.__catSim.game.player.yaw !== yaw, before, { timeout: 500 });
  }).toPass({ timeout: 15_000 });
  await page.mouse.move(at.x, at.y);
  await expect(async () => {
    const first = await view(page);
    await page.waitForTimeout(120);
    expect(await view(page)).toEqual(first);
  }).toPass({ timeout: 15_000 });
}

/** Moves the captured mouse and reports how far the view turned once the game has taken it all in. */
async function moveMouse(page, from, dx, dy) {
  const before = await view(page);
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 4 });
  let after = before;
  await expect(async () => {
    const seen = await view(page);
    await page.waitForTimeout(120);
    after = await view(page);
    expect(after).not.toEqual(before);
    expect(after).toEqual(seen);
  }).toPass({ timeout: 15_000 });
  return { yaw: after.yaw - before.yaw, pitch: after.pitch - before.pitch };
}

test.describe('desktop: first-play coach tips', () => {
  test('teaches look, walk, jump and the action key one at a time, then switches itself off for next time', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page);
    await page.waitForFunction(() => document.pointerLockElement !== null);
    await expect(coach(page)).toHaveText('👀 Move the mouse to look around (or use ← →)');

    // Each tip goes away only when the player does what it says, with real input. Sweeping the
    // mouse back and forth is what a player does until the view responds.
    await expect(async () => {
      await page.mouse.move(640, 360);
      await page.mouse.move(240, 360, { steps: 8 });
      await expect(coach(page)).toHaveText('🐾 W A S D to walk — hold Shift to run', { timeout: 1000 });
    }).toPass({ timeout: 20_000 });

    await page.keyboard.down('KeyS');
    await expect(coach(page)).toHaveText('⤴ Space jumps onto furniture — the best things are up high');
    await page.keyboard.up('KeyS');

    await page.keyboard.press('Space');
    await expect(coach(page)).toHaveText('🐾 E or click pounces — and eats, bats or scratches whatever is in reach');

    await page.keyboard.press('KeyE');
    await expect(coach(page)).toBeHidden();

    // Lessons learnt: the tips box is now unticked, and a new round (even after a reload) stays quiet.
    await page.keyboard.press('KeyP');
    await pauseSettings(page).locator('summary').click();
    await expect(pauseSettings(page).getByLabel('Show how-to-play tips')).not.toBeChecked();
    await page.reload();
    await play(page);
    await expect(page.locator('#hud')).toBeVisible();
    await expect(coach(page)).toBeHidden();

    // Asking for them again from the pause screen brings the first tip straight back.
    await page.keyboard.press('KeyP');
    await pauseSettings(page).locator('summary').click();
    await pauseSettings(page).getByLabel('Show how-to-play tips').check();
    await page.locator('#btn-resume').click();
    await expect(coach(page)).toHaveText('👀 Move the mouse to look around (or use ← →)');
    expect(errors).toEqual([]);
  });
});

test.describe('desktop: comfort settings', () => {
  test('look speed and inverted look change how the mouse turns the view, and are remembered', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    const centre = { x: 640, y: 360 };

    // Default first: 100 px right turns right by 100 × sensitivity; 60 px down looks down.
    await play(page);
    await mouseSteers(page, centre);
    const normal = await moveMouse(page, centre, 100, 60);
    expect(normal.yaw).toBeCloseTo(-100 * MOUSE_SENSITIVITY, 2);
    expect(normal.pitch).toBeCloseTo(-60 * MOUSE_SENSITIVITY, 2);

    // Pause, open the panel, double the look speed with the keyboard and invert up/down.
    await page.keyboard.press('KeyP');
    await pauseSettings(page).locator('summary').click();
    const speed = pauseSettings(page).getByLabel('Look speed');
    await expect(speed).toHaveValue('1');
    await speed.focus();
    await page.keyboard.press('End');
    await expect(pauseSettings(page).locator('output')).toHaveText('2.0×');
    await pauseSettings(page).getByLabel('Invert up / down look').check();
    await page.locator('#btn-resume').click();
    await mouseSteers(page, centre);

    const tuned = await moveMouse(page, centre, 100, 60);
    expect(tuned.yaw).toBeCloseTo(-200 * MOUSE_SENSITIVITY, 2);
    expect(tuned.pitch).toBeCloseTo(120 * MOUSE_SENSITIVITY, 2);

    // Arrow-key turning follows the same setting, so keyboard-only players get it too.
    const before = await view(page);
    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction((yaw) => window.__catSim.game.player.yaw > yaw + 0.3, before.yaw);
    await page.keyboard.up('ArrowLeft');

    // Remembered across a reload, and shown the same on the start screen's copy of the panel.
    await page.reload();
    await expect(page.locator('#screen-start')).toBeVisible();
    await startSettings(page).locator('summary').click();
    await expect(startSettings(page).getByLabel('Look speed')).toHaveValue('2');
    await expect(startSettings(page).getByLabel('Invert up / down look')).toBeChecked();
    await expect(startSettings(page).getByLabel('Left-handed touch controls')).not.toBeChecked();

    // And it can be put back from there, entirely by keyboard.
    await startSettings(page).getByLabel('Look speed').focus();
    await page.keyboard.press('Home');
    await expect(startSettings(page).locator('output')).toHaveText('0.5×');
    await startSettings(page).getByLabel('Invert up / down look').focus();
    await page.keyboard.press('Space');
    await expect(startSettings(page).getByLabel('Invert up / down look')).not.toBeChecked();
    await play(page);
    await mouseSteers(page, centre);
    const slow = await moveMouse(page, centre, 100, 60);
    expect(slow.yaw).toBeCloseTo(-50 * MOUSE_SENSITIVITY, 2);
    expect(slow.pitch).toBeCloseTo(-30 * MOUSE_SENSITIVITY, 2);
    expect(errors).toEqual([]);
  });
});
