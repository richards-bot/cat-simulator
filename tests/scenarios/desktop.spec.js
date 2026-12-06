import { expect, test } from '@playwright/test';

import { FULL_QUALITY, LOW_QUALITY, countCanvasColours, faceRival, openGame, play, snapshot, teleport, waitForChoice } from './helpers.js';

test.describe('desktop: keyboard and mouse', () => {
  test('start screen explains the objective and controls, then the 3D flat renders at full quality', async ({ page }) => {
    const errors = await openGame(page, FULL_QUALITY);
    await expect(page).toHaveTitle('3d Cat Simulator');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^3d Cat Simulator —/);
    await expect(page.getByRole('heading', { name: '🐾 3d Cat Simulator', exact: true })).toBeVisible();
    await expect(page.locator('#screen-start')).toContainText('score 600 points');
    await expect(page.locator('#help-desktop')).toContainText('Jump');
    await expect(page.locator('#touch-controls')).toBeHidden();

    await play(page);
    await expect(page.locator('#screen-start')).toBeHidden();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#timer')).toHaveText(/(8:00|7:5\d)/);
    await expect(page.locator('#scent')).toContainText('Sausage');
    expect(await countCanvasColours(page)).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });

  test('walks with WASD, looks with the mouse and arrow keys, jumps with Space', async ({ page }) => {
    await openGame(page);
    await play(page);
    const start = await snapshot(page);

    await page.keyboard.down('KeyW');
    await page.waitForFunction((z) => window.__catSim.game.player.z > z + 0.5, start.player.z);
    await page.keyboard.up('KeyW');

    await page.mouse.move(640, 360);
    await page.mouse.move(760, 330, { steps: 6 });
    await page.waitForFunction((yaw) => Math.abs(window.__catSim.game.player.yaw - yaw) > 0.05, start.player.yaw);
    const afterMouse = await snapshot(page);
    expect(afterMouse.player.yaw).toBeLessThan(start.player.yaw);

    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction((yaw) => window.__catSim.game.player.yaw > yaw + 0.3, afterMouse.player.yaw);
    await page.keyboard.up('ArrowLeft');

    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__catSim.game.player.y > 0.6);
    await page.waitForFunction(() => window.__catSim.game.player.onGround);
  });

  test('jumps up onto furniture', async ({ page }) => {
    await openGame(page);
    await play(page);
    await teleport(page, -3, 0, 1.75, Math.PI);
    // Hold forward until the cat is over the seat, then let go and land. Letting go after a fixed
    // 250 ms of real time dropped it short of the sofa whenever the machine ran the game slowly.
    await page.keyboard.down('KeyW');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__catSim.game.player.z > 2.2);
    await page.keyboard.up('KeyW');
    await page.waitForFunction(() => {
      const { player } = window.__catSim.game;
      return player.onGround && player.y >= 0.42;
    });
    const landed = await snapshot(page);
    expect(landed.player.z).toBeGreaterThan(2.1);
    expect(landed.player.z).toBeLessThan(3.2);
  });

  test('finds food, eats it with E and scores', async ({ page }) => {
    await openGame(page);
    await play(page);
    await teleport(page, 1.7, 0, -0.15, 0, -0.5);
    await expect(page.locator('#prompt')).toHaveText('Press E to eat the kibble');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup').first()).toContainText('+10');
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#food-count')).toHaveText('1/16');
    await expect(page.locator('#prompt')).toBeHidden();
    await expect(page.locator('#goal-bar')).toHaveAttribute('aria-valuenow', '10');
  });

  test('catches a mouse by pouncing on it', async ({ page }) => {
    await openGame(page);
    await play(page);
    await page.evaluate(() => {
      const { game, teleport: move } = window.__catSim;
      move(-2, 0, -2, Math.PI);
      Object.assign(game.mice[0], { x: -2, z: -1.1, state: 'wander', path: null, pause: 99 });
    });
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup').first()).toContainText('Gotcha!');
    await expect(page.locator('#mouse-count')).toHaveText('1');
    await expect(page.locator('#score')).toHaveText('25');
  });

  test('pauses and resumes without the clock running', async ({ page }) => {
    await openGame(page);
    await play(page);
    await page.keyboard.press('KeyP');
    await expect(page.locator('#screen-pause')).toBeVisible();
    const paused = await snapshot(page);
    await page.waitForTimeout(600);
    expect((await snapshot(page)).remaining).toBe(paused.remaining);
    await page.locator('#btn-resume').click();
    await expect(page.locator('#screen-pause')).toBeHidden();
    await page.waitForFunction((t) => window.__catSim.game.remaining < t, paused.remaining);
  });
});

test.describe('desktop: the cat-flap encounter', () => {
  test('a rival comes in through the cat flap and the game waits for an explicit choice', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&rival=1`);
    await play(page);
    await teleport(page, -4.6, 0, 0, Math.PI / 2);
    await expect(page.locator('.toast').first()).toContainText('cat flap');
    // The flap visibly swings as the visitor pushes through.
    await page.waitForFunction(() => Math.abs(window.__catSim.flapAngle) > 0.5, null, { timeout: 15_000 });
    await waitForChoice(page);
    await expect(page.locator('#btn-befriend')).toContainText('Befriend');
    await expect(page.locator('#btn-fight')).toContainText('Fight');

    const frozen = await snapshot(page);
    await page.keyboard.press('Space');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
    const still = await snapshot(page);
    expect(still.state).toBe('choice');
    expect(still.remaining).toBe(frozen.remaining);
    expect(still.rival.state).toBe('choice');
  });

  test('befriending gives a bonus and a partner who catches mice for you', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&rival=1`);
    await play(page);
    await teleport(page, -4.6, 0, 0, Math.PI / 2);
    await waitForChoice(page);
    await page.locator('#btn-befriend').click();

    await expect(page.locator('#screen-choice')).toBeHidden();
    await expect(page.locator('#score')).toHaveText('40');
    await expect(page.locator('#friend')).toBeVisible();
    await expect(page.locator('.toast').last()).toContainText('friend');
    expect((await snapshot(page)).rival.state).toBe('friend');

    // Get out of the way on top of the fridge and let Biscuit hunt.
    await teleport(page, 6.6, 1.75, -4.6, 0);
    await page.waitForFunction(() => window.__catSim.game.stats.friendCatches >= 1, null, { timeout: 40_000 });
    const after = await snapshot(page);
    // 40 for the friendship, 5 for discovering that the fridge top is a nap spot, 10 per shared mouse.
    expect(after.stats.spotsFound).toBe(1);
    expect(after.score).toBe(40 + 5 + after.stats.friendCatches * 10);
    expect(after.stats.hitsTaken).toBe(0);
    expect(after.rival.state).toBe('friend');
  });

  test('fighting: three pounces win a bonus and double points, and the rival leaves by the flap', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&rival=1`);
    await play(page);
    await teleport(page, -4.6, 0, 0, Math.PI / 2);
    await waitForChoice(page);
    await page.keyboard.press('KeyF');

    await expect(page.locator('#screen-choice')).toBeHidden();
    await expect(page.locator('#fight-hud')).toBeVisible();
    await expect(page.locator('#fight-hearts')).toHaveText('♥♥♥');
    await expect(page.locator('#friend')).toBeHidden();

    for (const hpLeft of [2, 1, 0]) {
      await page.waitForFunction(() => window.__catSim.game.rival.phase !== 'stagger');
      await faceRival(page);
      await page.keyboard.press('KeyE');
      await page.waitForFunction((hp) => window.__catSim.game.rival.hp === hp, hpLeft);
    }

    await expect(page.locator('#fight-hud')).toBeHidden();
    await expect(page.locator('#boost')).toContainText('Double points');
    const won = await snapshot(page);
    expect(won.stats.rivalOutcome).toBe('fightWon');
    expect(won.score).toBeGreaterThanOrEqual(160 - 15 * won.stats.hitsTaken);
    await page.waitForFunction(() => window.__catSim.game.rival.state === 'gone', null, { timeout: 20_000 });
    await expect(page.locator('#rival-tracker')).toBeHidden();
  });

  test('fighting: standing in front of a lunge costs points', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&rival=1`);
    await play(page);
    await teleport(page, -4.6, 0, 0, Math.PI / 2);
    await waitForChoice(page);
    await page.locator('#btn-fight').click();
    await page.evaluate(() => {
      window.__catSim.game.score.total = 50;
    });
    await page.waitForFunction(() => window.__catSim.game.stats.hitsTaken >= 1, null, { timeout: 20_000 });
    await expect(page.locator('.popup-bad').first()).toContainText('Ouch');
    expect((await snapshot(page)).score).toBeLessThan(50);
  });
});

test.describe('desktop: round end and replay', () => {
  test('shows the result when time runs out and Play again starts a fresh round', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&time=4`);
    await play(page);
    await teleport(page, 1.7, 0, -0.15, 0);
    await page.keyboard.press('KeyE');
    await expect(page.locator('#screen-over')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#over-score')).toHaveText('10');
    await expect(page.locator('#over-rank')).toContainText('Sleepy Kitten');
    await expect(page.locator('#over-verdict')).toContainText('590 points short');
    await expect(page.locator('#over-food')).toHaveText('1/16');
    await expect(page.locator('#over-best')).toContainText('10');

    await page.locator('#btn-again').click();
    await expect(page.locator('#screen-over')).toBeHidden();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#food-count')).toHaveText('0/16');
    const fresh = await snapshot(page);
    expect(fresh.state).toBe('playing');
    expect(fresh.remaining).toBeGreaterThan(3);
    expect(fresh.stats.foodsEaten).toBe(0);
  });

  test('remembers the best score on the start screen', async ({ page }) => {
    await openGame(page, `${LOW_QUALITY}&time=3`);
    await play(page);
    await teleport(page, 1.7, 0, -0.15, 0);
    await page.keyboard.press('KeyE');
    await expect(page.locator('#screen-over')).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.locator('#start-best')).toHaveText('🏆 Best score: 10');
  });
});

test.describe('desktop: sound toggle', () => {
  test('M mutes, the setting is remembered, and the button does not steal the jump key', async ({ page }) => {
    await openGame(page);
    await play(page);
    const mute = page.locator('#btn-mute');
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('KeyM');
    await expect(mute).toHaveAttribute('aria-pressed', 'true');
    await expect(mute).toHaveAccessibleName('Unmute sound');
    await page.keyboard.press('KeyM');
    await expect(mute).toHaveAttribute('aria-pressed', 'false');

    // Activating the button itself (as a touch or switch user would) must hand focus back to the game.
    await page.evaluate(() => document.getElementById('btn-mute').click());
    await expect(mute).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__catSim.game.player.y > 0.5);
    await expect(mute).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await play(page);
    await expect(page.locator('#btn-mute')).toHaveAttribute('aria-pressed', 'true');
  });
});
